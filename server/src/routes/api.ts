import { Router } from "express";
import { z } from "zod";
import { compareSync, hashSync } from "bcryptjs";
import { Store, id, now, type Row } from "../database/db.ts";
import {
  authentication,
  roles,
  newToken,
  tokenHash,
  cookieToken,
} from "../middleware/auth.ts";
import {
  fail,
  requireRow,
  canOperate,
  requireFloor,
  ranking,
  publicRanking,
  zones,
  tick,
  joinQueue,
  queueAction,
  reserve,
  activeStates,
  pump,
  sessionMinutes,
} from "../services/operations.ts";
import { restroomSearch, startRestroom } from "../services/restrooms.ts";
import { analytics, type Filters } from "../services/analytics.ts";

const text = z.string().trim().min(1).max(2000);
const key = z.string().min(1).max(100);
const reason = z
  .string()
  .trim()
  .min(5, "Укажите причину (минимум 5 символов)")
  .max(2000);
const date = z.string().datetime({ offset: true });
const role = z.enum(["STUDENT", "FLOOR_REP", "COMMANDANT", "ADMIN"]);
const staff = ["COMMANDANT", "ADMIN"];
const managers = ["COMMANDANT", "FLOOR_REP"];
const choreRows = (s: Store) =>
  s.all(
    "SELECT c.*,t.name type_name,s.room_id,u.username approver_name FROM chores c JOIN chore_types t ON t.id=c.type_id LEFT JOIN students s ON s.id=c.student_id LEFT JOIN users u ON u.id=c.approved_by ORDER BY c.due_at DESC,c.id",
  );

export function api(s: Store) {
  const api = Router();
  const account = (user: Row) => {
    const student = user.student_id
      ? s.get(
          "SELECT st.*,r.number room FROM students st JOIN rooms r ON r.id=st.room_id WHERE st.id=?",
          user.student_id,
        )
      : null;
    return {
      ...user,
      student,
      rank: student
        ? ranking(s).find((r) => r.student_id === student.id)
        : null,
      unread: s.get(
        "SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read_at IS NULL",
        user.id,
      )!.n,
    };
  };
  api.get("/auth/session", (req, res) => {
    const user = s.get(
      "SELECT u.id,u.username,u.role,u.student_id,u.assigned_floor FROM sessions se JOIN users u ON u.id=se.user_id WHERE se.token_hash=? AND se.expires_at>? AND u.disabled=0",
      tokenHash(cookieToken(req)),
      now(),
    );
    res.json(user ? account(user) : null);
  });
  const attempts = new Map<string, { count: number; until: number }>();
  api.post("/auth/login", (req, res) => {
    const body = z
      .object({ username: key, password: z.string().min(1).max(128) })
      .parse(req.body);
    const addr = req.ip || "local";
    const attempt = attempts.get(addr);
    if (attempt && attempt.until > Date.now() && attempt.count >= 20)
      fail(429, "Слишком много попыток. Повторите через 10 минут.");
    const user = s.get(
      "SELECT * FROM users WHERE username=? COLLATE NOCASE",
      body.username,
    );
    if (
      !user ||
      user.disabled ||
      !compareSync(body.password, user.password_hash)
    ) {
      attempts.set(addr, {
        count: attempt && attempt.until > Date.now() ? attempt.count + 1 : 1,
        until: Date.now() + 600000,
      });
      fail(401, "Неверный ID или пароль");
    }
    attempts.delete(addr);
    const token = newToken();
    s.run(
      "INSERT INTO sessions VALUES(?,?,?)",
      tokenHash(token),
      user.id,
      new Date(Date.now() + 7 * 86400000).toISOString(),
    );
    res.cookie("hive_session", token, {
      httpOnly: true,
      sameSite: "strict",
      secure:
        process.env.NODE_ENV === "production" &&
        process.env.COOKIE_SECURE === "true",
      maxAge: 7 * 86400000,
      path: "/",
    });
    s.audit(user.id, "LOGIN", "user", user.id, {});
    res.json({
      id: user.id,
      username: user.username,
      role: user.role,
      student_id: user.student_id,
      assigned_floor: user.assigned_floor,
    });
  });
  api.use(authentication(s));
  // Recover persisted deadlines on all requests, in addition to the timer.
  api.use((_req, _res, next) => {
    tick(s);
    next();
  });
  api.post("/auth/logout", (req, res) => {
    s.run(
      "DELETE FROM sessions WHERE token_hash=?",
      tokenHash(cookieToken(req)),
    );
    res.clearCookie("hive_session", { path: "/" });
    res.json({ ok: true });
  });
  api.get("/auth/me", (req, res) => {
    res.json(account(req.user));
  });
  api.get("/floors", (req, res) =>
    res.json(
      s
        .all(
          "SELECT f.*,d.name dormitory_name,d.is_demo FROM floors f JOIN dormitories d ON d.id=f.dormitory_id ORDER BY f.dormitory_id,f.number",
        )
        .filter(
          (f) =>
            req.user.role !== "FLOOR_REP" || f.id === req.user.assigned_floor,
        ),
    ),
  );
  api.get("/restrooms/available", (req, res) =>
    res.json(restroomSearch(s, req.user)),
  );
  api.post("/restrooms/:id/start", (req, res) =>
    res.status(201).json(startRestroom(s, req.user, String(req.params.id))),
  );
  api.post("/restrooms/assistance", (req, res) => {
    z.object({}).strict().parse(req.body);
    if (!req.user.student_id) fail(403, "Только для жителей");
    res.status(201).json(
      s.tx(() => {
        const student = requireRow(
          s.get("SELECT * FROM students WHERE id=?", req.user.student_id),
        );
        if (
          s.get(
            "SELECT id FROM assistance_requests WHERE student_id=? AND state='OPEN'",
            student.id,
          )
        )
          fail(409, "Просьба о помощи уже отправлена");
        const aid = id();
        s.run(
          "INSERT INTO assistance_requests(id,student_id,floor_id,created_at) VALUES(?,?,?,?)",
          aid,
          student.id,
          student.floor_id,
          now(),
        );
        for (const u of s.all(
          "SELECT id,role FROM users WHERE disabled=0 AND (role='COMMANDANT' OR (role='FLOOR_REP' AND assigned_floor=?))",
          student.floor_id,
        ))
          s.run(
            "INSERT INTO notifications VALUES(?,?,?,?,?,?,NULL)",
            id(),
            u.id,
            "Нужна помощь",
            `${student.id} просит помочь найти доступный туалет.`,
            u.role === "COMMANDANT" ? "/commandant" : "/floor",
            now(),
          );
        s.audit(req.user.id, "RESTROOM_ASSISTANCE", "assistance", aid, {});
        return { id: aid };
      }),
    );
  });
  api.get("/assistance", roles(...managers), (req, res) =>
    res.json(
      s
        .all("SELECT * FROM assistance_requests ORDER BY created_at DESC")
        .filter(
          (a) =>
            req.user.role === "COMMANDANT" ||
            a.floor_id === req.user.assigned_floor,
        ),
    ),
  );
  api.post("/assistance/:id/resolve", roles(...managers), (req, res) => {
    res.json(
      s.tx(() => {
        const a = requireRow(
          s.get("SELECT * FROM assistance_requests WHERE id=?", req.params.id),
        );
        requireFloor(req.user, a.floor_id);
        if (a.state !== "OPEN") fail(409, "Просьба уже закрыта");
        s.run(
          "UPDATE assistance_requests SET state='RESOLVED',resolved_at=?,resolved_by=? WHERE id=?",
          now(),
          req.user.id,
          a.id,
        );
        s.audit(req.user.id, "ASSISTANCE_RESOLVE", "assistance", a.id, {});
        s.notifyStudent(
          a.student_id,
          "Просьба обработана",
          "Сотрудник обработал вашу просьбу о помощи.",
          "/queues",
        );
        return { ok: true };
      }),
    );
  });
  api.get("/duty-reviews", roles(...managers), (req, res) =>
    res.json(
      s
        .all(
          "SELECT r.*,u.username reviewer_name,c.type_id,t.name type_name,p.amount,CASE WHEN r.decision='APPROVED' AND c.status='COMPLETED' AND c.approved_by=r.reviewer_id AND NOT EXISTS(SELECT 1 FROM point_transactions fix WHERE fix.correction_of=r.point_transaction_id) THEN 1 ELSE 0 END can_revoke FROM duty_reviews r JOIN users u ON u.id=r.reviewer_id JOIN chores c ON c.id=r.duty_id JOIN chore_types t ON t.id=c.type_id LEFT JOIN point_transactions p ON p.id=r.point_transaction_id ORDER BY r.created_at DESC,r.rowid DESC",
        )
        .filter(
          (r) =>
            req.user.role === "COMMANDANT" ||
            r.floor_id === req.user.assigned_floor,
        ),
    ),
  );
  api.post("/duty-reviews/:id/revoke", roles("COMMANDANT"), (req, res) => {
    const body = z.object({ reason }).parse(req.body);
    res.json(
      s.tx(() => {
        const review = requireRow(
          s.get(
            "SELECT * FROM duty_reviews WHERE id=? AND decision='APPROVED'",
            req.params.id,
          ),
        );
        const chore = requireRow(
          s.get("SELECT * FROM chores WHERE id=?", review.duty_id),
        );
        if (
          chore.status !== "COMPLETED" ||
          chore.approved_by !== review.reviewer_id ||
          s.get(
            "SELECT 1 FROM duty_reviews WHERE duty_id=? AND decision='REVOKED' AND rowid>(SELECT rowid FROM duty_reviews WHERE id=?)",
            chore.id,
            review.id,
          )
        )
          fail(409, "Это решение уже отменено или заменено");
        const point = requireRow(
          s.get(
            "SELECT * FROM point_transactions WHERE id=?",
            review.point_transaction_id,
          ),
        );
        if (
          s.get(
            "SELECT 1 FROM point_transactions WHERE correction_of=?",
            point.id,
          )
        )
          fail(409, "Начисление уже скорректировано");
        const pid = id();
        s.run(
          "INSERT INTO point_transactions(id,student_id,amount,reason,duty_id,created_at,actor_id,unique_key,correction_of) VALUES(?,?,?,?,?,?,?,?,?)",
          pid,
          chore.student_id,
          -point.amount,
          body.reason,
          chore.id,
          now(),
          req.user.id,
          "correction-" + point.id,
          point.id,
        );
        s.run(
          "UPDATE chores SET status='REJECTED',approved_at=NULL,approved_by=NULL,approved_role=NULL,rejection_reason=? WHERE id=?",
          body.reason,
          chore.id,
        );
        s.run(
          "INSERT INTO duty_reviews VALUES(?,?,?,?,?,?,'REVOKED',?,?,?)",
          id(),
          chore.id,
          chore.student_id,
          chore.floor_id,
          req.user.id,
          req.user.role,
          body.reason,
          pid,
          now(),
        );
        s.audit(req.user.id, "DUTY_APPROVAL_REVOKED", "chore", chore.id, {
          review_id: review.id,
          reason: body.reason,
          point_transaction_id: pid,
        });
        s.notifyStudent(
          chore.student_id,
          "Решение по дежурству исправлено",
          body.reason,
          "/chores",
        );
        return { ok: true };
      }),
    );
  });
  api.get("/zones", (req, res) => res.json(zones(s, req.user)));
  api.get("/zones/:id/queue", (req, res) => {
    const zone = requireRow(
      s.get("SELECT * FROM zones WHERE id=?", req.params.id),
    );
    requireFloor(req.user, zone.floor_id);
    const entries = s.all(
      `SELECT id,student_id,state,joined_at,called_at,expires_at FROM queue_entries WHERE zone_id=? AND state IN ${activeStates} ORDER BY CASE WHEN state='IN_PROGRESS' THEN 0 ELSE 1 END,joined_at,rowid`,
      zone.id,
    );
    res.json({
      zone: zones(s, req.user).find((z) => z.id === zone.id),
      entries: entries.map((e, i) => ({
        ...e,
        student_id:
          e.student_id === req.user.student_id ||
          canOperate(req.user, zone.floor_id)
            ? e.student_id
            : null,
        is_me: e.student_id === req.user.student_id,
        position: i + 1,
      })),
    });
  });
  api.post("/queues/join", (req, res) => {
    const body = z
      .object({ zone_id: key, student_id: key.optional() })
      .parse(req.body);
    res.status(201).json(joinQueue(s, req.user, body.zone_id, body.student_id));
  });
  for (const action of ["confirm", "start", "finish", "cancel"])
    api.post(`/queues/:id/${action}`, (req, res) => {
      const body = z.object({ reason: reason.optional() }).parse(req.body);
      res.json(
        queueAction(s, req.user, String(req.params.id), action, body.reason),
      );
    });
  api.post("/zones/:id/observe", roles(...managers), (req, res) => {
    const body = z
      .object({
        state: z.enum(["AVAILABLE", "MAINTENANCE", "UNKNOWN"]),
        reason,
        occupants: z.number().int().min(0).max(10).default(0),
        student_id: key.optional(),
      })
      .parse(req.body);
    res.json(
      s.tx(() => {
        const zone = requireRow(
          s.get("SELECT * FROM zones WHERE id=?", req.params.id),
        );
        if (!canOperate(req.user, zone.floor_id)) fail(403, "Недоступный этаж");
        if (body.occupants > zone.capacity)
          fail(400, "Занятость превышает вместимость");
        if (body.state !== "AVAILABLE" && body.occupants)
          fail(400, "Сначала откройте зону");
        if (
          s.get(
            `SELECT 1 FROM queue_entries WHERE zone_id=? AND state IN ('CALLED','CONFIRMED','IN_PROGRESS')`,
            zone.id,
          )
        )
          fail(
            409,
            "Сначала завершите или отмените активные сеансы и вызовы с указанием причины",
          );
        if (body.student_id) {
          const student = requireRow(
            s.get("SELECT * FROM students WHERE id=?", body.student_id),
          );
          requireFloor(req.user, student.floor_id);
          if (body.occupants !== 1)
            fail(400, "Для зарегистрированного жителя укажите одно место");
          if (
            s.get(
              `SELECT 1 FROM queue_entries WHERE student_id=? AND state IN ${activeStates}`,
              body.student_id,
            ) ||
            s.get(
              "SELECT 1 FROM usage_sessions WHERE student_id=? AND finished_at IS NULL",
              body.student_id,
            )
          )
            fail(409, "Житель уже использует зону или очередь");
        }
        s.run(
          "UPDATE usage_sessions SET finished_at=? WHERE zone_id=? AND queue_entry_id IS NULL AND finished_at IS NULL",
          now(),
          zone.id,
        );
        const end = new Date(
          Date.now() + sessionMinutes(s, zone) * 60000,
        ).toISOString();
        if (
          body.occupants &&
          s.get(
            "SELECT 1 FROM reservations WHERE zone_id=? AND status IN ('RESERVED','ACTIVATED') AND starts_at<? AND ends_at>?",
            zone.id,
            end,
            now(),
          )
        )
          fail(409, "Занятость пересекается с записью по времени");
        s.run(
          "UPDATE zones SET state=?,observation_reason=?,observed_at=?,observed_by=? WHERE id=?",
          body.state,
          body.reason,
          now(),
          req.user.id,
          zone.id,
        );
        for (let i = 0; i < body.occupants; i++)
          s.run(
            "INSERT INTO usage_sessions(id,zone_id,student_id,started_at,expected_end,observed_by,reason) VALUES(?,?,?,?,?,?,?)",
            id(),
            zone.id,
            body.student_id || null,
            now(),
            end,
            req.user.id,
            body.reason,
          );
        s.audit(req.user.id, "ZONE_OBSERVATION", "zone", zone.id, body);
        pump(s, zone.id);
        return { ok: true };
      }),
    );
  });
  api.get("/reservations", (req, res) =>
    res.json(
      s
        .all(
          "SELECT r.*,z.name zone_name,z.floor_id FROM reservations r JOIN zones z ON z.id=r.zone_id ORDER BY starts_at",
        )
        .filter((r) =>
          req.user.role === "FLOOR_REP"
            ? r.floor_id === req.user.assigned_floor
            : staff.includes(req.user.role) ||
              r.student_id === req.user.student_id,
        ),
    ),
  );
  api.post("/reservations", (req, res) => {
    const body = z.object({ zone_id: key, starts_at: date }).parse(req.body);
    res.status(201).json(reserve(s, req.user, body.zone_id, body.starts_at));
  });
  api.post("/reservations/:id/cancel", (req, res) => {
    const body = z.object({ reason: reason.optional() }).parse(req.body);
    res.json(
      s.tx(() => {
        const r = requireRow(
          s.get(
            "SELECT r.*,z.floor_id FROM reservations r JOIN zones z ON z.id=r.zone_id WHERE r.id=?",
            req.params.id,
          ),
        );
        if (
          r.student_id !== req.user.student_id &&
          (!canOperate(req.user, r.floor_id) || !body.reason)
        )
          fail(403, "Недостаточно прав");
        if (r.status !== "RESERVED")
          fail(409, "Отменить можно только будущую запись");
        s.run("UPDATE reservations SET status='CANCELLED' WHERE id=?", r.id);
        s.audit(req.user.id, "RESERVATION_CANCEL", "reservation", r.id, body);
        pump(s, r.zone_id);
        return { ok: true };
      }),
    );
  });
  api.get("/chore-types", (_req, res) =>
    res.json(s.all("SELECT * FROM chore_types WHERE active=1")),
  );
  api.post("/chore-types", roles("COMMANDANT"), (req, res) => {
    const body = z.object({ name: text }).parse(req.body);
    const tid = id();
    s.run("INSERT INTO chore_types VALUES(?,?,1)", tid, body.name);
    s.audit(req.user.id, "CHORE_TYPE_CREATE", "chore_type", tid, body);
    res.status(201).json({ id: tid });
  });
  api.get("/chores", (req, res) => {
    let rows = choreRows(s);
    if (req.user.role === "STUDENT")
      rows = rows.filter(
        (c) =>
          c.student_id === req.user.student_id ||
          (c.student_id === null &&
            c.classification === "ADDITIONAL" &&
            c.status === "ASSIGNED" &&
            c.due_at > now() &&
            c.floor_id ===
              s.get(
                "SELECT floor_id FROM students WHERE id=?",
                req.user.student_id,
              )?.floor_id),
      );
    if (req.user.role === "FLOOR_REP")
      rows = rows.filter((c) => c.floor_id === req.user.assigned_floor);
    res.json(rows);
  });
  api.post("/chores", roles("COMMANDANT"), (req, res) => {
    const body = z
      .object({
        type_id: key,
        student_id: key.nullable().optional(),
        floor_id: z.number().int().min(1).max(4),
        description: reason,
        due_at: date,
        classification: z.enum(["MANDATORY", "ADDITIONAL"]),
      })
      .parse(req.body);
    body.due_at = new Date(body.due_at).toISOString();
    if (body.due_at <= now()) fail(400, "Срок должен быть в будущем");
    if (
      body.type_id === "community-help" &&
      body.classification !== "ADDITIONAL"
    )
      fail(400, "Помощь общежитию должна быть дополнительным заданием");
    if (!body.student_id && body.classification === "MANDATORY")
      fail(400, "Выберите студента");
    requireRow(
      s.get("SELECT id FROM chore_types WHERE id=? AND active=1", body.type_id),
    );
    if (
      body.student_id &&
      requireRow(
        s.get("SELECT floor_id FROM students WHERE id=?", body.student_id),
      ).floor_id !== body.floor_id
    )
      fail(400, "Этаж задания должен совпадать с этажом студента");
    const cid = id("duty-");
    s.tx(() => {
      s.run(
        "INSERT INTO chores(id,student_id,type_id,floor_id,description,assigned_at,due_at,classification,status,source) VALUES(?,?,?,?,?,?,?,?,'ASSIGNED','application')",
        cid,
        body.student_id || null,
        body.type_id,
        body.floor_id,
        body.description,
        now(),
        body.due_at,
        body.classification,
      );
      s.audit(req.user.id, "CHORE_CREATE", "chore", cid, body);
      if (body.student_id)
        s.notifyStudent(
          body.student_id,
          "Новое дежурство",
          body.description,
          "/chores",
        );
    });
    res.status(201).json({ id: cid });
  });
  for (const action of ["claim", "start", "submit", "approve", "reject"])
    api.post(`/chores/:id/${action}`, (req, res) => {
      const body = z
        .object({ reason: reason.optional(), evidence: text.optional() })
        .parse(req.body);
      res.json(
        s.tx(() => {
          const c = requireRow(
            s.get("SELECT * FROM chores WHERE id=?", req.params.id),
          );
          if (["approve", "reject"].includes(action)) {
            if (!["COMMANDANT", "FLOOR_REP"].includes(req.user.role))
              fail(403, "Недостаточно прав для проверки");
            requireFloor(req.user, c.floor_id);
            if (
              req.user.role === "FLOOR_REP" &&
              s.get("SELECT floor_id FROM students WHERE id=?", c.student_id)
                ?.floor_id !== req.user.assigned_floor
            )
              fail(403, "Студент не относится к вашему этажу");
            if (c.student_id === req.user.student_id)
              fail(403, "Нельзя проверять своё задание");
          } else if (!req.user.student_id)
            fail(403, "Действие доступно студенту");
          else if (action !== "claim" && c.student_id !== req.user.student_id)
            fail(403, "Это не ваше дежурство");
          if (action === "claim") {
            if (
              c.student_id ||
              c.classification !== "ADDITIONAL" ||
              c.status !== "ASSIGNED" ||
              c.due_at <= now()
            )
              fail(409, "Задание уже недоступно");
            const st = requireRow(
              s.get("SELECT * FROM students WHERE id=?", req.user.student_id),
            );
            if (st.floor_id !== c.floor_id)
              fail(403, "Дополнительные задания доступны на вашем этаже");
            const active = s.get(
              "SELECT COUNT(*) n FROM chores WHERE student_id=? AND classification='ADDITIONAL' AND status NOT IN ('COMPLETED','CANCELLED')",
              st.id,
            )!.n;
            if (active >= s.setting("extra_active_limit"))
              fail(409, "Сначала завершите текущее дополнительное задание");
            const earned = s.get(
              "SELECT COALESCE(SUM(amount),0) n FROM point_transactions WHERE student_id=? AND rule_id IN ('ADDITIONAL_DUTY_COMPLETION','APPROVED_COMMUNITY_HELP') AND created_at>=?",
              st.id,
              now().slice(0, 7) + "-01T00:00:00.000Z",
            )!.n;
            const reward = s.get(
              "SELECT amount FROM point_rules WHERE id=?",
              c.type_id === "community-help"
                ? "APPROVED_COMMUNITY_HELP"
                : "ADDITIONAL_DUTY_COMPLETION",
            )!.amount;
            if (earned + reward > s.setting("extra_points_monthly_limit"))
              fail(409, "Достигнут месячный лимит дополнительных PTS");
            s.run(
              "UPDATE chores SET student_id=?,assigned_at=? WHERE id=?",
              st.id,
              now(),
              c.id,
            );
          } else if (action === "start") {
            if (!["ASSIGNED", "OVERDUE", "REJECTED"].includes(c.status))
              fail(409, "Задание нельзя начать в этом статусе");
            s.run("UPDATE chores SET status='IN_PROGRESS' WHERE id=?", c.id);
          } else if (action === "submit") {
            if (
              !["ASSIGNED", "IN_PROGRESS", "OVERDUE", "REJECTED"].includes(
                c.status,
              )
            )
              fail(409, "Задание уже отправлено или закрыто");
            if (!body.evidence) fail(400, "Опишите выполненную работу");
            s.run(
              "UPDATE chores SET status='PENDING_REVIEW',submitted_at=?,evidence=?,rejection_reason=NULL WHERE id=?",
              now(),
              body.evidence,
              c.id,
            );
          } else if (action === "approve") {
            if (c.status !== "PENDING_REVIEW")
              fail(409, "Нет отправленной работы для проверки");
            const rule =
              c.type_id === "community-help"
                ? "APPROVED_COMMUNITY_HELP"
                : c.classification === "ADDITIONAL"
                  ? "ADDITIONAL_DUTY_COMPLETION"
                  : c.submitted_at <= c.due_at
                    ? "ON_TIME_DUTY_COMPLETION"
                    : "LATE_DUTY_COMPLETION";
            if (c.classification === "ADDITIONAL") {
              const earned = s.get(
                "SELECT COALESCE(SUM(amount),0) n FROM point_transactions WHERE student_id=? AND rule_id IN ('ADDITIONAL_DUTY_COMPLETION','APPROVED_COMMUNITY_HELP') AND created_at>=?",
                c.student_id,
                now().slice(0, 7) + "-01T00:00:00.000Z",
              )!.n;
              if (
                earned +
                  s.get("SELECT amount FROM point_rules WHERE id=?", rule)!
                    .amount >
                s.setting("extra_points_monthly_limit")
              )
                fail(409, "Месячный лимит дополнительных PTS исчерпан");
            }
            s.run(
              "UPDATE chores SET status='COMPLETED',completed_at=submitted_at,approved_at=?,approved_by=?,approved_role=? WHERE id=?",
              now(),
              req.user.id,
              req.user.role,
              c.id,
            );
            const revoked = s.get(
              "SELECT id FROM duty_reviews WHERE duty_id=? AND decision='REVOKED' ORDER BY rowid DESC LIMIT 1",
              c.id,
            );
            const awardKey = revoked
              ? `completion-${c.id}-after-${revoked.id}`
              : `completion-${c.id}`;
            s.award(c.student_id, rule, awardKey, c.id, null, req.user.id);
            s.run(
              "INSERT INTO duty_reviews VALUES(?,?,?,?,?,?,'APPROVED',NULL,?,?)",
              id(),
              c.id,
              c.student_id,
              c.floor_id,
              req.user.id,
              req.user.role,
              s.get(
                "SELECT id FROM point_transactions WHERE unique_key=?",
                awardKey,
              )!.id,
              now(),
            );
            s.notifyStudent(
              c.student_id,
              "Дежурство принято",
              "Работа подтверждена. PTS начислены.",
              "/chores",
            );
          } else if (action === "reject") {
            if (c.status !== "PENDING_REVIEW" || !body.reason)
              fail(409, "Укажите причину отклонения отправленной работы");
            s.run(
              "UPDATE chores SET status='REJECTED',rejection_reason=? WHERE id=?",
              body.reason,
              c.id,
            );
            s.run(
              "INSERT INTO duty_reviews VALUES(?,?,?,?,?,?,'REJECTED',?,NULL,?)",
              id(),
              c.id,
              c.student_id,
              c.floor_id,
              req.user.id,
              req.user.role,
              body.reason,
              now(),
            );
            s.notifyStudent(
              c.student_id,
              "Нужна доработка",
              body.reason,
              "/chores",
            );
          }
          s.audit(
            req.user.id,
            "CHORE_" + action.toUpperCase(),
            "chore",
            c.id,
            body,
          );
          return s.get("SELECT * FROM chores WHERE id=?", c.id);
        }),
      );
    });
  api.get("/points/me", (req, res) =>
    res.json({
      points: s.get(
        "SELECT COALESCE(SUM(amount),0) points FROM point_transactions WHERE student_id=?",
        req.user.student_id || "",
      )!.points,
      rank: ranking(s).find((r) => r.student_id === req.user.student_id),
      rules: s.all("SELECT * FROM point_rules"),
      extra_monthly_limit: s.setting("extra_points_monthly_limit"),
      extra_active_limit: s.setting("extra_active_limit"),
    }),
  );
  api.post("/chores/:id/cancel", roles("COMMANDANT"), (req, res) => {
    const body = z.object({ reason }).parse(req.body);
    res.json(
      s.tx(() => {
        const chore = requireRow(
          s.get("SELECT * FROM chores WHERE id=?", req.params.id),
        );
        if (
          chore.source === "historical" ||
          ["COMPLETED", "CANCELLED"].includes(chore.status)
        )
          fail(409, "Историческое или завершённое задание нельзя отменить");
        s.run("UPDATE chores SET status='CANCELLED' WHERE id=?", chore.id);
        s.audit(req.user.id, "CHORE_CANCEL", "chore", chore.id, body);
        if (chore.student_id)
          s.notifyStudent(
            chore.student_id,
            "Дежурство отменено",
            body.reason,
            "/chores",
          );
        return { ok: true };
      }),
    );
  });
  api.get("/points/history", (req, res) =>
    res.json(
      s.all(
        "SELECT * FROM point_transactions WHERE student_id=? ORDER BY created_at DESC,id",
        req.user.student_id || "",
      ),
    ),
  );
  api.get("/ranking", (req, res) =>
    res.json(publicRanking(s, req.user.student_id)),
  );
  api.post("/points/:id/correct", roles("COMMANDANT"), (req, res) => {
    const body = z.object({ reason }).parse(req.body);
    res.json(
      s.tx(() => {
        const p = requireRow(
          s.get("SELECT * FROM point_transactions WHERE id=?", req.params.id),
        );
        if (p.correction_of)
          fail(409, "Исправление уже является компенсирующей записью");
        if (
          s.get("SELECT 1 FROM point_transactions WHERE correction_of=?", p.id)
        )
          fail(409, "Запись уже скорректирована");
        const pid = id();
        s.run(
          "INSERT INTO point_transactions(id,student_id,amount,reason,created_at,actor_id,unique_key,correction_of) VALUES(?,?,?,?,?,?,?,?)",
          pid,
          p.student_id,
          -p.amount,
          body.reason,
          now(),
          req.user.id,
          `correction-${p.id}`,
          p.id,
        );
        s.audit(
          req.user.id,
          "POINT_CORRECTION",
          "point_transaction",
          p.id,
          body,
        );
        return { id: pid };
      }),
    );
  });
  for (const view of ["overview", "visits", "heatmap", "chores", "fairness"])
    api.get("/analytics/" + view, (req, res) => {
      const filters = z
        .object({
          from: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
          to: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
          floor: z.coerce.number().int().positive().optional(),
          zone_type: z.enum(["kitchen", "shower", "restroom"]).optional(),
          weekday: z.coerce.number().int().min(0).max(6).optional(),
          aggregation: z.enum(["total", "average"]).optional(),
          zone: key.optional(),
          duty_type: key.optional(),
          duty_status: z
            .enum([
              "ASSIGNED",
              "IN_PROGRESS",
              "PENDING_REVIEW",
              "COMPLETED",
              "OVERDUE",
              "REJECTED",
              "CANCELLED",
            ])
            .optional(),
          source: z.enum(["historical", "application"]).optional(),
        })
        .parse(req.query);
      if (filters.from && filters.to && filters.from > filters.to)
        fail(400, "Начало периода позже окончания");
      if (req.user.role === "FLOOR_REP") {
        if (filters.floor) requireFloor(req.user, filters.floor);
        filters.floor = req.user.assigned_floor;
      }
      if (["chores", "fairness"].includes(view) && req.user.role === "STUDENT")
        fail(403, "Аналитика дежурств доступна сотрудникам и старосте");
      const data = analytics(s, filters as Filters);
      if (req.user.role === "STUDENT") {
        data.workloads = [];
        data.ranking = [];
      }
      res.json(data);
    });
  api.get("/notifications", (req, res) =>
    res.json(
      s.all(
        "SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC,id",
        req.user.id,
      ),
    ),
  );
  api.post("/notifications/read", (req, res) => {
    s.run(
      "UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL",
      now(),
      req.user.id,
    );
    res.json({ ok: true });
  });
  api.post("/notifications/:id/read", (req, res) => {
    s.run(
      "UPDATE notifications SET read_at=? WHERE id=? AND user_id=?",
      now(),
      req.params.id,
      req.user.id,
    );
    res.json({ ok: true });
  });
  api.get("/relocation/places", (_req, res) =>
    res.json(
      s.all(
        `SELECT p.*,d.name dormitory_name,p.capacity-(SELECT COUNT(*) FROM relocation_applications a WHERE a.place_id=p.id AND a.status IN ('APPROVED','COMPLETED')) available FROM relocation_places p JOIN dormitories d ON d.id=p.dormitory_id`,
      ),
    ),
  );
  api.get("/relocation/applications", (req, res) => {
    let rows = s.all(
      "SELECT a.*,p.title FROM relocation_applications a JOIN relocation_places p ON p.id=a.place_id ORDER BY a.created_at",
    );
    if (!staff.includes(req.user.role))
      rows = rows.filter((r) => r.student_id === req.user.student_id);
    const ranks = ranking(s);
    res.json(
      rows.map((r) => ({
        ...r,
        priority: ranks.find((v) => v.student_id === r.student_id)?.position,
      })),
    );
  });
  api.post("/relocation/applications", (req, res) => {
    const body = z.object({ place_id: key, reason }).parse(req.body);
    if (!req.user.student_id) fail(403, "Подать заявку может студент");
    res.json(
      s.tx(() => {
        requireRow(
          s.get("SELECT * FROM relocation_places WHERE id=?", body.place_id),
        );
        if (
          s.get(
            "SELECT 1 FROM relocation_applications WHERE student_id=? AND status IN ('SUBMITTED','UNDER_REVIEW','APPROVED','WAITLISTED')",
            req.user.student_id,
          )
        )
          fail(409, "У вас уже есть активная заявка");
        const rid = id();
        s.run(
          "INSERT INTO relocation_applications(id,student_id,place_id,reason,status,created_at) VALUES(?,?,?,?,'SUBMITTED',?)",
          rid,
          req.user.student_id,
          body.place_id,
          body.reason,
          now(),
        );
        s.audit(req.user.id, "RELOCATION_SUBMIT", "application", rid, body);
        return { id: rid };
      }),
    );
  });
  api.post(
    "/relocation/applications/:id/review",
    roles(...staff),
    (req, res) => {
      const body = z
        .object({
          status: z.enum([
            "UNDER_REVIEW",
            "APPROVED",
            "REJECTED",
            "WAITLISTED",
            "COMPLETED",
          ]),
          reason,
        })
        .parse(req.body);
      res.json(
        s.tx(() => {
          const a = requireRow(
            s.get(
              "SELECT * FROM relocation_applications WHERE id=?",
              req.params.id,
            ),
          );
          const transitions: Record<string, string[]> = {
            SUBMITTED: ["UNDER_REVIEW", "REJECTED", "WAITLISTED"],
            UNDER_REVIEW: ["APPROVED", "REJECTED", "WAITLISTED"],
            WAITLISTED: ["UNDER_REVIEW", "REJECTED"],
            APPROVED: ["COMPLETED", "REJECTED"],
          };
          if (!transitions[a.status]?.includes(body.status))
            fail(409, "Недопустимый переход статуса");
          if (body.status === "APPROVED") {
            const place = requireRow(
              s.get("SELECT * FROM relocation_places WHERE id=?", a.place_id),
            );
            const filled = s.get(
              "SELECT COUNT(*) n FROM relocation_applications WHERE place_id=? AND status IN ('APPROVED','COMPLETED')",
              a.place_id,
            )!.n;
            if (filled >= place.capacity)
              fail(409, "Свободных мест больше нет");
          }
          s.run(
            "UPDATE relocation_applications SET status=?,decision_reason=?,reviewed_at=?,reviewed_by=? WHERE id=?",
            body.status,
            body.reason,
            now(),
            req.user.id,
            a.id,
          );
          s.audit(req.user.id, "RELOCATION_REVIEW", "application", a.id, body);
          s.notifyStudent(
            a.student_id,
            "Решение по переселению",
            body.reason,
            "/relocation",
          );
          return { ok: true };
        }),
      );
    },
  );
  api.get("/students", roles("FLOOR_REP", ...staff), (req, res) => {
    const floor = req.query.floor
      ? z.coerce.number().int().min(1).max(4).parse(req.query.floor)
      : undefined;
    if (floor) requireFloor(req.user, floor);
    const scope =
      req.user.role === "FLOOR_REP" ? req.user.assigned_floor : floor;
    const ranks = ranking(s);
    res.json(
      s
        .all(
          "SELECT st.*,r.number room,u.role,u.username FROM students st JOIN rooms r ON r.id=st.room_id LEFT JOIN users u ON u.student_id=st.id ORDER BY st.id",
        )
        .filter((st) => !scope || st.floor_id === scope)
        .map((st) => ({
          ...st,
          points: ranks.find((r) => r.student_id === st.id)?.points,
          position: ranks.find((r) => r.student_id === st.id)?.position,
        })),
    );
  });
  api.get("/violations", roles("COMMANDANT"), (_req, res) =>
    res.json(s.all("SELECT * FROM violations ORDER BY created_at DESC,id")),
  );
  api.post("/violations", roles("COMMANDANT"), (req, res) => {
    const body = z
      .object({ student_id: key, description: reason })
      .parse(req.body);
    res.json(
      s.tx(() => {
        requireRow(
          s.get("SELECT id FROM students WHERE id=?", body.student_id),
        );
        const vid = id();
        s.run(
          "INSERT INTO violations VALUES(?,?,?,?,?,'application')",
          vid,
          body.student_id,
          body.description,
          now(),
          req.user.id,
        );
        s.award(
          body.student_id,
          "CONFIRMED_VIOLATION",
          vid,
          null,
          vid,
          req.user.id,
        );
        s.audit(req.user.id, "VIOLATION_REGISTER", "violation", vid, body);
        s.notifyStudent(
          body.student_id,
          "Зарегистрировано нарушение",
          body.description,
          "/profile",
        );
        return { id: vid };
      }),
    );
  });
  api.get("/floor/reports", roles("FLOOR_REP", "COMMANDANT"), (req, res) =>
    res.json(
      s
        .all("SELECT * FROM floor_reports ORDER BY created_at DESC")
        .filter(
          (r) =>
            req.user.role === "COMMANDANT" ||
            r.floor_id === req.user.assigned_floor,
        ),
    ),
  );
  api.post("/floor/reports", roles("FLOOR_REP"), (req, res) => {
    const body = z
      .object({
        kind: z.enum(["PROBLEM", "CHORE_PROPOSAL"]),
        description: reason,
      })
      .parse(req.body);
    const rid = id();
    s.run(
      "INSERT INTO floor_reports(id,floor_id,user_id,kind,description,created_at) VALUES(?,?,?,?,?,?)",
      rid,
      req.user.assigned_floor,
      req.user.id,
      body.kind,
      body.description,
      now(),
    );
    s.audit(req.user.id, "FLOOR_REPORT", "report", rid, body);
    res.status(201).json({ id: rid });
  });
  api.post("/floor/reports/:id/resolve", roles("COMMANDANT"), (req, res) => {
    const body = z.object({ reason }).parse(req.body);
    requireRow(s.get("SELECT id FROM floor_reports WHERE id=?", req.params.id));
    s.run(
      "UPDATE floor_reports SET status='RESOLVED' WHERE id=?",
      req.params.id,
    );
    s.audit(
      req.user.id,
      "FLOOR_REPORT_RESOLVE",
      "report",
      String(req.params.id),
      body,
    );
    res.json({ ok: true });
  });
  api.get("/admin/users", roles("ADMIN"), (_req, res) =>
    res.json(
      s.all(
        "SELECT id,username,role,student_id,assigned_floor,disabled,created_at FROM users ORDER BY username",
      ),
    ),
  );
  api.post("/admin/users", roles("ADMIN"), (req, res) => {
    const body = z
      .object({
        username: z.string().regex(/^[a-zA-Z0-9._-]{3,50}$/),
        role: z.enum(["COMMANDANT", "ADMIN"]),
        password: z.string().min(12).max(128),
        reason,
      })
      .parse(req.body);
    const uid = id();
    s.tx(() => {
      s.run(
        "INSERT INTO users VALUES(?,?,?,?,NULL,NULL,0,?)",
        uid,
        body.username,
        hashSync(body.password, 10),
        body.role,
        now(),
      );
      s.audit(req.user.id, "USER_CREATE", "user", uid, {
        username: body.username,
        role: body.role,
        reason: body.reason,
      });
    });
    res.status(201).json({ id: uid });
  });
  api.get("/students/:id/points", roles("COMMANDANT"), (req, res) => {
    requireRow(s.get("SELECT id FROM students WHERE id=?", req.params.id));
    res.json(
      s.all(
        "SELECT * FROM point_transactions WHERE student_id=? ORDER BY created_at DESC,id",
        req.params.id,
      ),
    );
  });
  api.patch("/admin/users/:id", roles("ADMIN"), (req, res) => {
    const body = z
      .object({
        role: role.optional(),
        assigned_floor: z.number().int().min(1).max(4).nullable().optional(),
        disabled: z.boolean().optional(),
        password: z.string().min(12).max(128).optional(),
        reason,
      })
      .parse(req.body);
    res.json(
      s.tx(() => {
        const user = requireRow(
          s.get("SELECT * FROM users WHERE id=?", req.params.id),
        );
        if (
          user.id === req.user.id &&
          (body.disabled || (body.role && body.role !== "ADMIN"))
        )
          fail(409, "Нельзя лишить себя доступа администратора");
        const newRole = body.role || user.role;
        const floor =
          body.assigned_floor === undefined
            ? user.assigned_floor
            : body.assigned_floor;
        if (
          newRole === "FLOOR_REP" &&
          (!user.student_id ||
            !floor ||
            s.get("SELECT floor_id FROM students WHERE id=?", user.student_id)!
              .floor_id !== floor)
        )
          fail(400, "Староста должен жить на назначенном этаже");
        if (newRole === "STUDENT" && !user.student_id)
          fail(400, "У этой учётной записи нет профиля студента");
        s.run(
          "UPDATE users SET role=?,assigned_floor=?,disabled=?,password_hash=? WHERE id=?",
          newRole,
          newRole === "FLOOR_REP" ? floor : null,
          body.disabled === undefined ? user.disabled : Number(body.disabled),
          body.password ? hashSync(body.password, 10) : user.password_hash,
          user.id,
        );
        s.run("DELETE FROM sessions WHERE user_id=?", user.id);
        s.audit(req.user.id, "USER_UPDATE", "user", user.id, {
          role: newRole,
          assigned_floor: floor,
          disabled: body.disabled,
          reason: body.reason,
          password_changed: !!body.password,
        });
        return { ok: true };
      }),
    );
  });
  api.get("/admin/settings", roles("ADMIN"), (_req, res) =>
    res.json({
      settings: s.all("SELECT * FROM settings"),
      rules: s.all("SELECT * FROM point_rules"),
    }),
  );
  api.patch("/admin/settings", roles("ADMIN"), (req, res) => {
    const body = z
      .object({
        rules: z
          .array(
            z.object({ id: key, amount: z.number().int().min(-100).max(100) }),
          )
          .max(6)
          .optional(),
        settings: z
          .array(
            z.object({
              key: z.enum([
                "shower_minutes",
                "restroom_minutes",
                "occupancy_report_minutes",
                "kitchen_minutes",
                "confirmation_minutes",
                "extra_points_monthly_limit",
                "extra_active_limit",
              ]),
              value: z.number().int().min(1).max(240),
            }),
          )
          .max(5)
          .optional(),
        reason,
      })
      .parse(req.body);
    s.tx(() => {
      for (const r of body.rules || []) {
        requireRow(s.get("SELECT id FROM point_rules WHERE id=?", r.id));
        const penalty = ["OVERDUE_DUTY", "CONFIRMED_VIOLATION"].includes(r.id);
        if ((penalty && r.amount > 0) || (!penalty && r.amount < 0))
          fail(
            400,
            "Штраф должен быть неположительным, награда — неотрицательной",
          );
        s.run(
          "UPDATE point_rules SET amount=?,version=version+1,updated_at=? WHERE id=?",
          r.amount,
          now(),
          r.id,
        );
      }
      for (const item of body.settings || [])
        s.run(
          "UPDATE settings SET value=? WHERE key=?",
          String(item.value),
          item.key,
        );
      s.audit(req.user.id, "SETTINGS_UPDATE", "settings", null, body);
    });
    res.json({ ok: true });
  });
  api.post("/admin/floors", roles("ADMIN"), (req, res) => {
    const body = z
      .object({
        dormitory_id: key,
        number: z.number().int().min(1).max(50),
        reason,
      })
      .parse(req.body);
    res.status(201).json(
      s.tx(() => {
        requireRow(
          s.get("SELECT id FROM dormitories WHERE id=?", body.dormitory_id),
        );
        const result = s.run(
          "INSERT INTO floors(dormitory_id,number) VALUES(?,?)",
          body.dormitory_id,
          body.number,
        );
        const fid = Number(result.lastInsertRowid);
        for (const [type, label] of [
          ["kitchen", "Кухня"],
          ["shower", "Душевая"],
          ["restroom", "Туалет"],
        ])
          s.run(
            "INSERT INTO zones(id,floor_id,type,name,state,source) VALUES(?,?,?,?,'UNKNOWN','application')",
            `${type}_${fid}`,
            fid,
            type,
            `${label} · ${body.number} этаж`,
          );
        s.audit(req.user.id, "FLOOR_CREATE", "floor", String(fid), body);
        return { id: fid };
      }),
    );
  });
  api.get("/admin/dormitories", roles("ADMIN"), (_req, res) =>
    res.json({
      dormitories: s.all("SELECT * FROM dormitories"),
      floors: s.all("SELECT * FROM floors"),
      rooms: s.all("SELECT * FROM rooms"),
      zones: s.all("SELECT * FROM zones"),
      places: s.all("SELECT * FROM relocation_places"),
    }),
  );
  api.post("/admin/dormitories", roles("ADMIN"), (req, res) => {
    const body = z.object({ name: text, reason }).parse(req.body);
    const did = id();
    s.run("INSERT INTO dormitories VALUES(?,?,1)", did, body.name);
    s.audit(req.user.id, "DORMITORY_CREATE", "dormitory", did, body);
    res.status(201).json({ id: did });
  });
  api.patch("/admin/dormitories/:id", roles("ADMIN"), (req, res) => {
    const body = z.object({ name: text, reason }).parse(req.body);
    requireRow(s.get("SELECT id FROM dormitories WHERE id=?", req.params.id));
    s.tx(() => {
      s.run(
        "UPDATE dormitories SET name=? WHERE id=?",
        body.name,
        req.params.id,
      );
      s.audit(
        req.user.id,
        "DORMITORY_UPDATE",
        "dormitory",
        String(req.params.id),
        body,
      );
    });
    res.json({ ok: true });
  });
  api.patch("/admin/rooms/:id", roles("ADMIN"), (req, res) => {
    const body = z.object({ number: key, reason }).parse(req.body);
    requireRow(s.get("SELECT id FROM rooms WHERE id=?", req.params.id));
    s.tx(() => {
      s.run("UPDATE rooms SET number=? WHERE id=?", body.number, req.params.id);
      s.audit(req.user.id, "ROOM_UPDATE", "room", String(req.params.id), body);
    });
    res.json({ ok: true });
  });
  api.patch("/admin/zones/:id", roles("ADMIN"), (req, res) => {
    const body = z
      .object({ name: text, capacity: z.number().int().min(1).max(10), reason })
      .parse(req.body);
    res.json(
      s.tx(() => {
        requireRow(s.get("SELECT * FROM zones WHERE id=?", req.params.id));
        if (
          s.get(
            `SELECT 1 FROM queue_entries WHERE zone_id=? AND state IN ${activeStates}`,
            req.params.id,
          ) ||
          s.get(
            "SELECT 1 FROM usage_sessions WHERE zone_id=? AND finished_at IS NULL",
            req.params.id,
          ) ||
          s.get(
            "SELECT 1 FROM reservations WHERE zone_id=? AND status IN ('RESERVED','ACTIVATED')",
            req.params.id,
          )
        )
          fail(
            409,
            "Менять вместимость можно только у зоны без активных записей",
          );
        s.run(
          "UPDATE zones SET name=?,capacity=? WHERE id=?",
          body.name,
          body.capacity,
          req.params.id,
        );
        s.audit(
          req.user.id,
          "ZONE_CONFIG",
          "zone",
          String(req.params.id),
          body,
        );
        return { ok: true };
      }),
    );
  });
  api.post("/admin/places", roles("ADMIN"), (req, res) => {
    const body = z
      .object({
        dormitory_id: key,
        title: text,
        description: reason,
        capacity: z.number().int().min(0).max(100),
        reason,
      })
      .parse(req.body);
    requireRow(
      s.get("SELECT id FROM dormitories WHERE id=?", body.dormitory_id),
    );
    const pid = id();
    s.run(
      "INSERT INTO relocation_places VALUES(?,?,?,?,?,1)",
      pid,
      body.dormitory_id,
      body.title,
      body.description,
      body.capacity,
    );
    s.audit(req.user.id, "PLACE_CREATE", "place", pid, body);
    res.status(201).json({ id: pid });
  });
  api.patch("/admin/places/:id", roles("ADMIN"), (req, res) => {
    const body = z
      .object({ capacity: z.number().int().min(0).max(100), reason })
      .parse(req.body);
    res.json(
      s.tx(() => {
        requireRow(
          s.get("SELECT * FROM relocation_places WHERE id=?", req.params.id),
        );
        const used = s.get(
          "SELECT COUNT(*) n FROM relocation_applications WHERE place_id=? AND status IN ('APPROVED','COMPLETED')",
          req.params.id,
        )!.n;
        if (body.capacity < used)
          fail(409, "Вместимость меньше числа одобренных мест");
        s.run(
          "UPDATE relocation_places SET capacity=? WHERE id=?",
          body.capacity,
          req.params.id,
        );
        s.audit(
          req.user.id,
          "PLACE_CAPACITY",
          "place",
          String(req.params.id),
          body,
        );
        return { ok: true };
      }),
    );
  });
  api.get("/admin/audit", roles("ADMIN"), (_req, res) =>
    res.json(
      s.all(
        "SELECT a.*,u.username FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC LIMIT 500",
      ),
    ),
  );
  return api;
}
