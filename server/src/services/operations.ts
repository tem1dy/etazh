import { Store, now, id, type Row } from "../database/db.ts";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}
export const requireRow = (
  row: Row | undefined,
  message = "Запись не найдена",
): Row => row || fail(404, message);
export const activeStates = "('WAITING','CALLED','CONFIRMED','IN_PROGRESS')";
export function canOperate(user: Row, floor: number) {
  return (
    user.role === "COMMANDANT" ||
    (user.role === "FLOOR_REP" && user.assigned_floor === floor)
  );
}
export function requireFloor(user: Row, floor: number) {
  if (user.role === "FLOOR_REP" && user.assigned_floor !== floor)
    fail(403, "Доступ разрешён только к вашему этажу");
}
export function ranking(s: Store): Row[] {
  return s
    .all(
      `SELECT s.id student_id,COALESCE(p.points,0) points,COALESCE(c.overdue,0) outstanding_overdue,COALESCE(v.violations,0) violations,s.gpa,s.floor_id FROM students s
    LEFT JOIN (SELECT student_id,SUM(amount) points FROM point_transactions GROUP BY student_id) p ON p.student_id=s.id
    LEFT JOIN (SELECT student_id,COUNT(*) overdue FROM chores WHERE overdue_at IS NOT NULL AND status NOT IN ('COMPLETED','CANCELLED') GROUP BY student_id) c ON c.student_id=s.id
    LEFT JOIN (SELECT student_id,COUNT(*) violations FROM violations GROUP BY student_id) v ON v.student_id=s.id
    ORDER BY points DESC,outstanding_overdue ASC,violations ASC,s.gpa DESC,s.id ASC`,
    )
    .map((row, i) => ({ ...row, position: i + 1 }));
}
export function publicRanking(s: Store, student?: string) {
  return ranking(s).map((r) => ({
    student_id: r.student_id,
    points: r.points,
    position: r.position,
    is_me: r.student_id === student,
  }));
}
export function sessionMinutes(s: Store, zone: Row) {
  return s.setting(zone.type + "_minutes");
}
function reservedCount(
  s: Store,
  zoneId: string,
  start: string,
  end: string,
  exclude?: string,
) {
  const windows = s.all(
    `SELECT starts_at,ends_at FROM reservations WHERE zone_id=? AND status IN ('RESERVED','ACTIVATED') AND starts_at<? AND ends_at>? AND id!=?`,
    zoneId,
    end,
    start,
    exclude || "",
  );
  return Math.max(
    0,
    ...[
      start,
      ...windows.map((w) => w.starts_at).filter((t) => t >= start && t < end),
    ].map(
      (point) =>
        windows.filter((w) => w.starts_at <= point && w.ends_at > point).length,
    ),
  );
}
export function pump(s: Store, zoneId: string) {
  const zone = requireRow(s.get("SELECT * FROM zones WHERE id=?", zoneId));
  const timestamp = now();
  if (["MAINTENANCE", "UNKNOWN"].includes(zone.state)) return;
  const locks = s.get(
    "SELECT COUNT(*) n FROM queue_entries WHERE zone_id=? AND state IN ('CALLED','CONFIRMED','IN_PROGRESS')",
    zoneId,
  )!.n;
  const manual = s.get(
    "SELECT COUNT(*) n FROM usage_sessions WHERE zone_id=? AND queue_entry_id IS NULL AND finished_at IS NULL",
    zoneId,
  )!.n;
  let free = zone.capacity - locks - manual;
  // Timed reservations explicitly precede walk-ins when their window begins.
  for (const reservation of s.all(
    "SELECT * FROM reservations WHERE zone_id=? AND status='RESERVED' AND starts_at<=? AND ends_at>? ORDER BY starts_at,id",
    zoneId,
    timestamp,
    timestamp,
  )) {
    if (free <= 0) break;
    if (
      s.get(
        `SELECT 1 FROM queue_entries WHERE student_id=? AND state IN ${activeStates}`,
        reservation.student_id,
      ) ||
      s.get(
        "SELECT 1 FROM usage_sessions WHERE student_id=? AND finished_at IS NULL",
        reservation.student_id,
      )
    )
      continue;
    const expires = new Date(
      Math.min(
        Date.now() + s.setting("confirmation_minutes") * 60000,
        Date.parse(reservation.ends_at),
      ),
    ).toISOString();
    s.run(
      "INSERT INTO queue_entries(id,student_id,zone_id,state,joined_at,called_at,expires_at,reservation_id) VALUES(?,?,?,'CALLED',?,?,?,?)",
      id(),
      reservation.student_id,
      zoneId,
      timestamp,
      timestamp,
      expires,
      reservation.id,
    );
    s.run(
      "UPDATE reservations SET status='ACTIVATED' WHERE id=?",
      reservation.id,
    );
    s.notifyStudent(
      reservation.student_id,
      "Время вашей записи",
      `${zone.name}: подтвердите готовность в течение ${s.setting("confirmation_minutes")} минут.`,
      `/queues/${zoneId}`,
    );
    free--;
  }
  const prospectiveEnd = new Date(
    Date.now() +
      sessionMinutes(s, zone) * 60000 +
      s.setting("confirmation_minutes") * 60000,
  ).toISOString();
  const reserved = reservedCount(s, zoneId, timestamp, prospectiveEnd);
  const activated = s.get(
    "SELECT COUNT(*) n FROM queue_entries WHERE zone_id=? AND reservation_id IS NOT NULL AND state IN ('CALLED','CONFIRMED','IN_PROGRESS')",
    zoneId,
  )!.n;
  free -= Math.max(0, reserved - activated);
  for (const entry of s.all(
    "SELECT * FROM queue_entries WHERE zone_id=? AND state='WAITING' ORDER BY joined_at,rowid",
    zoneId,
  )) {
    if (free-- <= 0) break;
    const expires = new Date(
      Date.now() + s.setting("confirmation_minutes") * 60000,
    ).toISOString();
    s.run(
      "UPDATE queue_entries SET state='CALLED',called_at=?,expires_at=? WHERE id=?",
      timestamp,
      expires,
      entry.id,
    );
    s.notifyStudent(
      entry.student_id,
      "Ваша очередь подошла",
      `${zone.name}: подтвердите готовность в течение ${s.setting("confirmation_minutes")} минут.`,
      `/queues/${zoneId}`,
    );
  }
}
export function tick(s: Store) {
  s.tx(() => {
    const timestamp = now();
    for (const entry of s.all(
      "SELECT * FROM queue_entries WHERE state IN ('CALLED','CONFIRMED') AND expires_at<=?",
      timestamp,
    )) {
      s.run(
        "UPDATE queue_entries SET state='EXPIRED',finished_at=? WHERE id=?",
        timestamp,
        entry.id,
      );
      if (entry.reservation_id)
        s.run(
          "UPDATE reservations SET status='EXPIRED' WHERE id=?",
          entry.reservation_id,
        );
      s.notifyStudent(
        entry.student_id,
        "Подтверждение истекло",
        "Можно снова записаться в очередь.",
        `/queues/${entry.zone_id}`,
      );
    }
    s.run(
      "UPDATE reservations SET status='EXPIRED' WHERE status='RESERVED' AND ends_at<=?",
      timestamp,
    );
    for (const chore of s.all(
      "SELECT * FROM chores WHERE source='application' AND student_id IS NOT NULL AND due_at<? AND overdue_at IS NULL AND (status IN ('ASSIGNED','IN_PROGRESS','REJECTED') OR (status='PENDING_REVIEW' AND submitted_at>due_at))",
      timestamp,
    )) {
      s.run(
        "UPDATE chores SET overdue_at=due_at,status=CASE WHEN status='PENDING_REVIEW' THEN status ELSE 'OVERDUE' END WHERE id=?",
        chore.id,
      );
      s.award(
        chore.student_id,
        "OVERDUE_DUTY",
        `overdue-${chore.id}`,
        chore.id,
      );
      s.notifyStudent(
        chore.student_id,
        "Дежурство просрочено",
        "Завершите задание и отправьте его на проверку.",
        "/chores",
      );
    }
    s.run("DELETE FROM sessions WHERE expires_at<=?", timestamp);
    s.run(
      "UPDATE zones SET state='UNKNOWN' WHERE type='restroom' AND state='AVAILABLE' AND observed_at IS NOT NULL AND observed_at<? AND NOT EXISTS(SELECT 1 FROM usage_sessions u WHERE u.zone_id=zones.id AND u.finished_at IS NULL) AND NOT EXISTS(SELECT 1 FROM queue_entries q WHERE q.zone_id=zones.id AND q.state IN ('CALLED','CONFIRMED','IN_PROGRESS'))",
      new Date(
        Date.now() - s.setting("occupancy_report_minutes") * 60000,
      ).toISOString(),
    );
    for (const zone of s.all("SELECT id FROM zones")) pump(s, zone.id);
  });
}
export function zones(s: Store, user: Row): Row[] {
  const rows = s.all(
    "SELECT z.*,f.number floor,f.dormitory_id FROM zones z JOIN floors f ON f.id=z.floor_id ORDER BY z.floor_id,z.type",
  );
  return rows
    .filter(
      (z) => user.role !== "FLOOR_REP" || z.floor_id === user.assigned_floor,
    )
    .map((zone) => {
      const queue = s.all(
        `SELECT * FROM queue_entries WHERE zone_id=? AND state IN ${activeStates} ORDER BY CASE WHEN reservation_id IS NOT NULL THEN 0 ELSE 1 END,joined_at,rowid`,
        zone.id,
      );
      const sessions = s.all(
        "SELECT * FROM usage_sessions WHERE zone_id=? AND finished_at IS NULL",
        zone.id,
      );
      const my = queue.find((e) => e.student_id === user.student_id);
      const position = my
        ? queue
            .filter((e) => e.state !== "IN_PROGRESS")
            .findIndex((e) => e.id === my.id) + 1
        : null;
      const wait =
        Math.ceil(
          Math.max(
            0,
            queue.length +
              sessions.filter((u) => !u.queue_entry_id).length -
              zone.capacity +
              1,
          ) / zone.capacity,
        ) * sessionMinutes(s, zone);
      return {
        ...zone,
        state:
          zone.state === "AVAILABLE" && sessions.length >= zone.capacity
            ? "OCCUPIED"
            : zone.state,
        available_capacity: ["UNKNOWN", "MAINTENANCE"].includes(zone.state)
          ? null
          : Math.max(
              0,
              zone.capacity -
                sessions.length -
                queue.filter((e) => ["CALLED", "CONFIRMED"].includes(e.state))
                  .length,
            ),
        occupied_capacity: zone.state === "UNKNOWN" ? null : sessions.length,
        occupancy: sessions.length,
        waiting: queue.filter((e) => e.state !== "IN_PROGRESS").length,
        estimate_minutes: ["UNKNOWN", "MAINTENANCE"].includes(zone.state)
          ? null
          : sessions.some((u) => Date.parse(u.expected_end) <= Date.now())
            ? null
            : Math.max(
                wait,
                sessions.length >= zone.capacity
                  ? Math.max(
                      1,
                      Math.ceil(
                        (Math.min(
                          ...sessions.map((u) => Date.parse(u.expected_end)),
                        ) -
                          Date.now()) /
                          60000,
                      ),
                    )
                  : 0,
              ),
        my_entry: my
          ? { ...my, position, people_ahead: Math.max(0, (position || 1) - 1) }
          : null,
        session_minutes: sessionMinutes(s, zone),
        next_reservation:
          s.get(
            "SELECT starts_at FROM reservations WHERE zone_id=? AND status='RESERVED' AND starts_at>? ORDER BY starts_at LIMIT 1",
            zone.id,
            now(),
          )?.starts_at || null,
      };
    });
}
export function joinQueue(
  s: Store,
  user: Row,
  zoneId: string,
  studentId?: string,
) {
  const student = studentId || user.student_id;
  if (!student) fail(403, "Нужна учётная запись студента");
  return s.tx(() => {
    const zone = requireRow(s.get("SELECT * FROM zones WHERE id=?", zoneId));
    requireFloor(user, zone.floor_id);
    if (student !== user.student_id) {
      if (!canOperate(user, zone.floor_id))
        fail(403, "Нет прав на управление этой зоной");
      const resident = requireRow(
        s.get("SELECT * FROM students WHERE id=?", student),
      );
      requireFloor(user, resident.floor_id);
    }
    if (zone.state === "MAINTENANCE") fail(409, "Зона закрыта на обслуживание");
    if (
      s.get(
        `SELECT 1 FROM queue_entries WHERE student_id=? AND state IN ${activeStates}`,
        student,
      ) ||
      s.get(
        "SELECT 1 FROM usage_sessions WHERE student_id=? AND finished_at IS NULL",
        student,
      )
    )
      fail(409, "Уже есть активная очередь или сеанс");
    const entryId = id();
    s.run(
      "INSERT INTO queue_entries(id,student_id,zone_id,state,joined_at) VALUES(?,?,?,'WAITING',?)",
      entryId,
      student,
      zoneId,
      now(),
    );
    s.audit(user.id, "QUEUE_JOIN", "queue", entryId, { zone: zoneId, student });
    pump(s, zoneId);
    return s.get("SELECT * FROM queue_entries WHERE id=?", entryId);
  });
}
export function queueAction(
  s: Store,
  user: Row,
  entryId: string,
  action: string,
  reason?: string,
) {
  return s.tx(() => {
    const entry = requireRow(
      s.get(
        "SELECT q.*,z.floor_id FROM queue_entries q JOIN zones z ON z.id=q.zone_id WHERE q.id=?",
        entryId,
      ),
    );
    if (!(
      entry.student_id === user.student_id &&
      s.get("SELECT type FROM zones WHERE id=?", entry.zone_id)?.type ===
        "restroom"
    ))
      requireFloor(user, entry.floor_id);
    const own = entry.student_id === user.student_id;
    if (!own && (!canOperate(user, entry.floor_id) || !reason?.trim()))
      fail(403, "Укажите причину и проверьте права на зону");
    const timestamp = now();
    if (action === "confirm") {
      if (entry.state !== "CALLED" || entry.expires_at <= timestamp)
        fail(409, "Вызов уже истёк или недоступен");
      s.run(
        "UPDATE queue_entries SET state='CONFIRMED',confirmed_at=? WHERE id=?",
        timestamp,
        entryId,
      );
    } else if (action === "start") {
      if (entry.state !== "CONFIRMED" || entry.expires_at <= timestamp)
        fail(409, "Сначала подтвердите действующий вызов");
      const zone = requireRow(
        s.get("SELECT * FROM zones WHERE id=?", entry.zone_id),
      );
      if (["UNKNOWN", "MAINTENANCE"].includes(zone.state))
        fail(409, "Состояние зоны не позволяет начать сеанс");
      const count = s.get(
        "SELECT COUNT(*) n FROM usage_sessions WHERE zone_id=? AND finished_at IS NULL",
        entry.zone_id,
      )!.n;
      if (count >= zone.capacity) fail(409, "Все места заняты");
      let end = new Date(
        Date.now() + sessionMinutes(s, zone) * 60000,
      ).toISOString();
      if (entry.reservation_id)
        end = s.get(
          "SELECT ends_at FROM reservations WHERE id=?",
          entry.reservation_id,
        )!.ends_at;
      else if (
        count + reservedCount(s, zone.id, timestamp, end) >=
        zone.capacity
      )
        fail(409, "Сеанс пересекается с записью по времени");
      s.run("UPDATE queue_entries SET state='IN_PROGRESS' WHERE id=?", entryId);
      s.run(
        "INSERT INTO usage_sessions(id,zone_id,student_id,queue_entry_id,started_at,expected_end) VALUES(?,?,?,?,?,?)",
        id(),
        zone.id,
        entry.student_id,
        entry.id,
        timestamp,
        end,
      );
      s.run(
        "INSERT INTO access_logs VALUES(?,?,?,?,?,?,?)",
        id(),
        timestamp,
        new Date().toLocaleString("sv-SE", { timeZone: "Europe/Saratov" }),
        zone.id,
        zone.floor_id,
        entry.student_id,
        "application",
      );
    } else if (action === "finish") {
      if (entry.state !== "IN_PROGRESS") fail(409, "Сеанс ещё не начат");
      s.run(
        "UPDATE usage_sessions SET finished_at=? WHERE queue_entry_id=? AND finished_at IS NULL",
        timestamp,
        entryId,
      );
      s.run(
        "UPDATE queue_entries SET state='COMPLETED',finished_at=? WHERE id=?",
        timestamp,
        entryId,
      );
      if (entry.reservation_id)
        s.run(
          "UPDATE reservations SET status='COMPLETED' WHERE id=?",
          entry.reservation_id,
        );
      if (
        s.get("SELECT type FROM zones WHERE id=?", entry.zone_id)?.type ===
        "restroom"
      )
        s.run(
          "UPDATE zones SET observed_at=?,observed_by=?,observation_reason='Житель сообщил о завершении сеанса' WHERE id=?",
          timestamp,
          user.id,
          entry.zone_id,
        );
    } else if (action === "cancel") {
      if (!["WAITING", "CALLED", "CONFIRMED"].includes(entry.state))
        fail(409, "Эту запись уже нельзя отменить");
      s.run(
        "UPDATE queue_entries SET state='CANCELLED',finished_at=? WHERE id=?",
        timestamp,
        entryId,
      );
      if (entry.reservation_id)
        s.run(
          "UPDATE reservations SET status='CANCELLED' WHERE id=?",
          entry.reservation_id,
        );
    } else fail(400, "Неизвестное действие");
    s.audit(user.id, "QUEUE_" + action.toUpperCase(), "queue", entryId, {
      reason: reason || null,
    });
    pump(s, entry.zone_id);
    return s.get("SELECT * FROM queue_entries WHERE id=?", entryId);
  });
}
export function reserve(s: Store, user: Row, zoneId: string, startsAt: string) {
  if (!user.student_id) fail(403, "Только для студентов");
  return s.tx(() => {
    const zone = requireRow(s.get("SELECT * FROM zones WHERE id=?", zoneId));
    requireFloor(user, zone.floor_id);
    if (zone.type === "restroom")
      fail(400, "Для туалета не нужна предварительная запись");
    const start = new Date(startsAt).toISOString();
    if (
      Date.parse(start) < Date.now() + 60000 ||
      Date.parse(start) > Date.now() + 7 * 86400000
    )
      fail(400, "Выберите время от 1 минуты до 7 дней вперёд");
    if (zone.state === "MAINTENANCE") fail(409, "Зона закрыта");
    const end = new Date(
      Date.parse(start) + sessionMinutes(s, zone) * 60000,
    ).toISOString();
    const windows = s.all(
      "SELECT starts_at,ends_at FROM reservations WHERE zone_id=? AND status IN ('RESERVED','ACTIVATED') AND starts_at<? AND ends_at>?",
      zoneId,
      end,
      start,
    );
    for (const point of [
      start,
      ...windows.map((w) => w.starts_at).filter((t) => t >= start && t < end),
    ])
      if (
        windows.filter((w) => w.starts_at <= point && w.ends_at > point)
          .length >= zone.capacity
      )
        fail(409, "Это время уже занято");
    if (
      s.get(
        "SELECT 1 FROM reservations WHERE student_id=? AND status IN ('RESERVED','ACTIVATED') AND starts_at<? AND ends_at>?",
        user.student_id,
        end,
        start,
      )
    )
      fail(409, "У вас уже есть запись в это время");
    if (
      s.get(
        "SELECT 1 FROM usage_sessions WHERE zone_id=? AND finished_at IS NULL AND expected_end>?",
        zoneId,
        start,
      )
    )
      fail(409, "В это время ещё идёт текущий сеанс");
    if (
      s.get(
        "SELECT COUNT(*) n FROM reservations WHERE student_id=? AND status='RESERVED'",
        user.student_id,
      )!.n >= 3
    )
      fail(409, "Можно иметь до трёх будущих записей");
    const rid = id();
    s.run(
      "INSERT INTO reservations VALUES(?,?,?,?,?,'RESERVED',?)",
      rid,
      user.student_id,
      zoneId,
      start,
      end,
      now(),
    );
    s.audit(user.id, "RESERVATION_CREATE", "reservation", rid, {
      zoneId,
      start,
    });
    return s.get("SELECT * FROM reservations WHERE id=?", rid);
  });
}
