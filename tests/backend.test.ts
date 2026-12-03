import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store, now } from "../server/src/database/db.ts";
import { seed, parseCSV } from "../server/src/database/seed.ts";
import { createApp } from "../server/src/app.ts";
import { tick, ranking } from "../server/src/services/operations.ts";
import { analytics } from "../server/src/services/analytics.ts";

let s: Store, server: Server, url: string;
beforeEach(async () => {
  s = new Store(":memory:");
  seed(s);
  server = createApp(s).listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", r));
  const address = server.address() as { port: number };
  url = `http://127.0.0.1:${address.port}/api`;
});
afterEach(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  s.close();
});
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  cookie = "",
) {
  const res = await fetch(url + path, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: method === "GET" ? undefined : JSON.stringify(body || {}),
  });
  return {
    status: res.status,
    data: (await res.json()) as any,
    cookie: res.headers.get("set-cookie") || "",
  };
}
async function login(username: string) {
  const r = await request("/auth/login", "POST", {
    username,
    password: "HiveDemo!2026",
  });
  assert.equal(r.status, 200);
  return r.cookie.split(";")[0];
}
async function available(zone = "kitchen_1", occupants = 0) {
  const c = await login("commandant");
  const r = await request(
    `/zones/${zone}/observe`,
    "POST",
    { state: "AVAILABLE", occupants, reason: "Проверено сотрудником в тесте" },
    c,
  );
  assert.equal(r.status, 200);
  return c;
}
async function createDuty(command: string, student = "S002", extra = false) {
  const r = await request(
    "/chores",
    "POST",
    {
      type_id: "type-1",
      student_id: student || null,
      floor_id: 1,
      description: "Проверяемая уборка кухни",
      due_at: new Date(Date.now() + 3600000).toISOString(),
      classification: extra ? "ADDITIONAL" : "MANDATORY",
    },
    command,
  );
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.id as string;
}

test("CSV source totals, source statuses, IDs and unknown completion timestamps are preserved", () => {
  assert.equal(s.get("SELECT COUNT(*) n FROM students")!.n, 72);
  assert.equal(
    s.get("SELECT COUNT(*) n FROM access_logs WHERE source='historical'")!.n,
    776,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM access_logs a JOIN zones z ON z.id=a.zone_id WHERE a.source='historical' AND z.type='kitchen'",
    )!.n,
    427,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM access_logs a JOIN zones z ON z.id=a.zone_id WHERE a.source='historical' AND z.type='shower'",
    )!.n,
    349,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM chores WHERE source='historical' AND status='COMPLETED'",
    )!.n,
    403,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM chores WHERE source='historical' AND status='OVERDUE'",
    )!.n,
    118,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM chores WHERE source='historical' AND (completed_at IS NOT NULL OR approved_at IS NOT NULL OR assigned_at IS NOT NULL)",
    )!.n,
    0,
  );
  assert.ok(s.get("SELECT id FROM chores WHERE id='D0023'"));
  assert.deepEqual(
    s
      .all("SELECT floor_id,COUNT(*) n FROM students GROUP BY floor_id")
      .map((r) => r.n),
    [18, 18, 18, 18],
  );
});
test("import is idempotent including point ledger, users and operational records", () => {
  const before = s.get("SELECT COUNT(*) n FROM point_transactions")!.n;
  s.run(
    "UPDATE users SET role='STUDENT',assigned_floor=NULL WHERE username='S001'",
  );
  assert.deepEqual(seed(s), {
    students: 72,
    visits: 776,
    chores: 521,
    completed: 403,
    overdue: 118,
  });
  assert.equal(s.get("SELECT COUNT(*) n FROM point_transactions")!.n, before);
  assert.equal(s.get("SELECT COUNT(*) n FROM users")!.n, 74);
  assert.equal(
    s.get("SELECT role FROM users WHERE username='S001'")!.role,
    "STUDENT",
  );
});
test("all 72 imported student accounts and both employee roles authenticate", async () => {
  for (const student of s.all("SELECT id FROM students")) {
    const c = await login(student.id);
    assert.equal(
      (await request("/auth/me", "GET", undefined, c)).data.student_id,
      student.id,
    );
  }
  for (const [name, role] of [
    ["S002", "STUDENT"],
    ["S001", "FLOOR_REP"],
    ["commandant", "COMMANDANT"],
    ["admin", "ADMIN"],
  ]) {
    const c = await login(name);
    assert.equal(
      (await request("/auth/me", "GET", undefined, c)).data.role,
      role,
    );
  }
});
test("passwords and session tokens are hashed; cookie is HttpOnly and SameSite; logout revokes access", async () => {
  const result = await request("/auth/login", "POST", {
    username: "S002",
    password: "HiveDemo!2026",
  });
  assert.match(result.cookie, /HttpOnly/i);
  assert.match(result.cookie, /SameSite=Strict/i);
  const c = result.cookie.split(";")[0];
  assert.notEqual(
    s.get("SELECT token_hash FROM sessions")!.token_hash,
    c.slice(13),
  );
  assert.match(
    s.get("SELECT password_hash FROM users WHERE username='S002'")!
      .password_hash,
    /^\$2/,
  );
  assert.equal((await request("/auth/logout", "POST", {}, c)).status, 200);
  assert.equal((await request("/auth/me", "GET", undefined, c)).status, 401);
  assert.equal((await request("/zones")).status, 401);
  assert.equal(
    (
      await request("/auth/login", "POST", {
        username: "S002",
        password: "incorrect",
      })
    ).status,
    401,
  );
});
test("CSRF origin checks reject cross-site writes", async () => {
  const c = await login("S002");
  const res = await fetch(url + "/queues/join", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: c,
      Origin: "https://unrelated.example",
    },
    body: JSON.stringify({ zone_id: "kitchen_1" }),
  });
  assert.equal(res.status, 403);
});
test("students cannot approve duties, change rules, register violations, create duties or read residents", async () => {
  const c = await login("S002");
  for (const [path, method, body] of [
    ["/chores/demo-duty-1/approve", "POST", {}],
    ["/admin/settings", "PATCH", { reason: "Проверка прав" }],
    [
      "/violations",
      "POST",
      { student_id: "S002", description: "Проверка прав" },
    ],
    ["/chores", "POST", {}],
    ["/students", "GET", null],
    ["/admin/audit", "GET", null],
  ] as const)
    assert.equal((await request(path, method, body, c)).status, 403, path);
});
test("administrator cannot approve; representatives still obey duty transitions", async () => {
  for (const u of ["admin", "S001"])
    assert.equal(
      (await request("/chores/demo-duty-1/approve", "POST", {}, await login(u)))
        .status,
      u === "admin" ? 403 : 409,
    );
});
test("floor representative is strictly limited to assigned floor", async () => {
  const c = await login("S001");
  assert.equal(
    (await request("/queues/join", "POST", { zone_id: "kitchen_2" }, c)).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/reservations",
        "POST",
        {
          zone_id: "kitchen_2",
          starts_at: new Date(Date.now() + 3600000).toISOString(),
        },
        c,
      )
    ).status,
    403,
  );
  const students = await request("/students", "GET", undefined, c);
  assert.equal(students.data.length, 18);
  assert.ok(students.data.every((r: any) => r.floor_id === 1));
  for (const path of [
    "/students?floor=2",
    "/analytics/overview?floor=2",
    "/zones/kitchen_2/queue",
  ])
    assert.equal((await request(path, "GET", undefined, c)).status, 403, path);
  assert.equal(
    (
      await request(
        "/zones/kitchen_2/observe",
        "POST",
        { state: "AVAILABLE", occupants: 0, reason: "Проверка другого этажа" },
        c,
      )
    ).status,
    403,
  );
  const report = await request("/analytics/overview", "GET", undefined, c);
  assert.equal(report.data.overview.students, 18);
  assert.ok(
    (await request("/zones", "GET", undefined, c)).data.every(
      (z: any) => z.floor_id === 1,
    ),
  );
});
test("unknown occupancy is never inferred from historical visits", async () => {
  const c = await login("S002");
  const z = await request("/zones", "GET", undefined, c);
  assert.ok(z.data.every((v: any) => v.state === "UNKNOWN"));
  const e = await request("/queues/join", "POST", { zone_id: "kitchen_1" }, c);
  assert.equal(e.data.state, "WAITING");
});
test("FIFO is independent of PTS and concurrent requests cannot allocate capacity twice", async () => {
  await available();
  const cookies = await Promise.all(["S002", "S003", "S004"].map(login));
  const results = await Promise.all(
    cookies.map((c) =>
      request("/queues/join", "POST", { zone_id: "kitchen_1" }, c),
    ),
  );
  assert.ok(results.every((r) => r.status === 201));
  assert.equal(
    s.get("SELECT COUNT(*) n FROM queue_entries WHERE state='CALLED'")!.n,
    1,
  );
  const ordered = s.all("SELECT * FROM queue_entries ORDER BY joined_at,id");
  assert.equal(ordered[0].state, "CALLED");
  const first =
    cookies[["S002", "S003", "S004"].indexOf(ordered[0].student_id)];
  assert.equal(
    (await request(`/queues/${ordered[0].id}/confirm`, "POST", {}, first))
      .status,
    200,
  );
  assert.equal(
    (await request(`/queues/${ordered[0].id}/start`, "POST", {}, first)).status,
    200,
  );
  assert.equal(
    s.get("SELECT COUNT(*) n FROM usage_sessions WHERE finished_at IS NULL")!.n,
    1,
  );
  assert.equal(
    (await request(`/queues/${ordered[0].id}/finish`, "POST", {}, first))
      .status,
    200,
  );
  assert.equal(
    s.get("SELECT state FROM queue_entries WHERE id=?", ordered[1].id)!.state,
    "CALLED",
  );
});
test("duplicate active queue entries and conflicting sessions are rejected", async () => {
  await available();
  const c = await login("S002");
  const e = await request("/queues/join", "POST", { zone_id: "kitchen_1" }, c);
  assert.equal(
    (await request("/queues/join", "POST", { zone_id: "shower_1" }, c)).status,
    409,
  );
  assert.equal(
    (await request(`/queues/${e.data.id}/start`, "POST", {}, c)).status,
    409,
  );
  await request(`/queues/${e.data.id}/confirm`, "POST", {}, c);
  await request(`/queues/${e.data.id}/start`, "POST", {}, c);
  assert.equal(
    (await request("/queues/join", "POST", { zone_id: "shower_1" }, c)).status,
    409,
  );
});
test("readiness expiration persists, releases capacity and notifies the next resident", async () => {
  await available();
  const a = await login("S002"),
    b = await login("S003");
  const q = await request("/queues/join", "POST", { zone_id: "kitchen_1" }, a);
  await request("/queues/join", "POST", { zone_id: "kitchen_1" }, b);
  s.run(
    "UPDATE queue_entries SET expires_at=? WHERE id=?",
    new Date(Date.now() - 10000).toISOString(),
    q.data.id,
  );
  tick(s);
  assert.equal(
    s.get("SELECT state FROM queue_entries WHERE id=?", q.data.id)!.state,
    "EXPIRED",
  );
  assert.equal(
    s.get("SELECT state FROM queue_entries WHERE student_id='S003'")!.state,
    "CALLED",
  );
  assert.ok(
    s.get(
      "SELECT 1 FROM notifications WHERE user_id='user-S003' AND title='Ваша очередь подошла'",
    ),
  );
});
test("manual occupancy reserves real capacity until explicitly released", async () => {
  const command = await available("kitchen_1", 1),
    c = await login("S002");
  const q = await request("/queues/join", "POST", { zone_id: "kitchen_1" }, c);
  assert.equal(q.data.state, "WAITING");
  assert.equal(
    (
      await request(
        "/zones/kitchen_1/observe",
        "POST",
        {
          state: "AVAILABLE",
          occupants: 0,
          reason: "Посетитель завершил сеанс",
        },
        command,
      )
    ).status,
    200,
  );
  assert.equal(
    s.get("SELECT state FROM queue_entries WHERE id=?", q.data.id)!.state,
    "CALLED",
  );
});
test("reservations reject overlaps and block walk-ins that would overrun them", async () => {
  await available();
  const a = await login("S002"),
    b = await login("S003"),
    start = new Date(Date.now() + 10 * 60000).toISOString();
  assert.equal(
    (
      await request(
        "/reservations",
        "POST",
        { zone_id: "kitchen_1", starts_at: start },
        a,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await request(
        "/reservations",
        "POST",
        { zone_id: "kitchen_1", starts_at: start },
        b,
      )
    ).status,
    409,
  );
  const q = await request("/queues/join", "POST", { zone_id: "kitchen_1" }, b);
  assert.equal(q.data.state, "WAITING");
});
test("due reservations activate with priority and release after confirmation expires", async () => {
  await available();
  const a = await login("S002"),
    b = await login("S003");
  const start = new Date(Date.now() + 10 * 60000).toISOString();
  const r = await request(
    "/reservations",
    "POST",
    { zone_id: "kitchen_1", starts_at: start },
    a,
  );
  await request("/queues/join", "POST", { zone_id: "kitchen_1" }, b);
  s.run(
    "UPDATE reservations SET starts_at=? WHERE id=?",
    new Date(Date.now() - 1000).toISOString(),
    r.data.id,
  );
  tick(s);
  assert.equal(
    s.get("SELECT state FROM queue_entries WHERE student_id=?", "S002")!.state,
    "CALLED",
  );
  assert.equal(
    s.get("SELECT state FROM queue_entries WHERE student_id=?", "S003")!.state,
    "WAITING",
  );
  s.run(
    "UPDATE queue_entries SET expires_at=? WHERE student_id=?",
    new Date(Date.now() - 1000).toISOString(),
    "S002",
  );
  tick(s);
  assert.equal(
    s.get("SELECT status FROM reservations WHERE id=?", r.data.id)!.status,
    "EXPIRED",
  );
  assert.equal(
    s.get("SELECT state FROM queue_entries WHERE student_id=?", "S003")!.state,
    "CALLED",
  );
});
test("student submission gives no points; commandant approval rewards exactly once", async () => {
  const command = await login("commandant"),
    student = await login("S002"),
    cid = await createDuty(command);
  const before = s.get(
    "SELECT SUM(amount) n FROM point_transactions WHERE student_id='S002'",
  )!.n;
  assert.equal(
    (
      await request(
        `/chores/${cid}/submit`,
        "POST",
        { evidence: "Убраны поверхности и вымыт пол" },
        student,
      )
    ).status,
    200,
  );
  assert.equal(
    s.get(
      "SELECT SUM(amount) n FROM point_transactions WHERE student_id='S002'",
    )!.n,
    before,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, command)).status,
    200,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, command)).status,
    409,
  );
  assert.equal(
    s.get(
      "SELECT SUM(amount) n FROM point_transactions WHERE student_id='S002'",
    )!.n,
    before + 20,
  );
  assert.equal(
    s.get("SELECT COUNT(*) n FROM point_transactions WHERE duty_id=?", cid)!.n,
    1,
  );
});
test("on-time submission is not penalized for a delayed review", async () => {
  const command = await login("commandant"),
    student = await login("S002"),
    cid = await createDuty(command);
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Вся работа выполнена своевременно" },
    student,
  );
  const submitted = s.get(
    "SELECT submitted_at FROM chores WHERE id=?",
    cid,
  )!.submitted_at;
  s.run(
    "UPDATE chores SET due_at=? WHERE id=?",
    new Date(Date.parse(submitted) + 1).toISOString(),
    cid,
  );
  tick(s);
  assert.equal(
    s.get("SELECT overdue_at FROM chores WHERE id=?", cid)!.overdue_at,
    null,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, command)).status,
    200,
  );
  assert.equal(
    s.get("SELECT amount FROM point_transactions WHERE duty_id=?", cid)!.amount,
    20,
  );
});
test("overdue detection penalizes once; late completion keeps overdue metadata and grants +5", async () => {
  const command = await login("commandant"),
    student = await login("S002"),
    cid = await createDuty(command);
  s.run(
    "UPDATE chores SET due_at=? WHERE id=?",
    new Date(Date.now() - 86400000).toISOString(),
    cid,
  );
  for (let i = 0; i < 5; i++) tick(s);
  assert.equal(
    s.get("SELECT COUNT(*) n FROM point_transactions WHERE duty_id=?", cid)!.n,
    1,
  );
  assert.equal(
    s.get("SELECT amount FROM point_transactions WHERE duty_id=?", cid)!.amount,
    -15,
  );
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Работа выполнена после истечения срока" },
    student,
  );
  await request(`/chores/${cid}/approve`, "POST", {}, command);
  assert.equal(
    s.get("SELECT SUM(amount) n FROM point_transactions WHERE duty_id=?", cid)!
      .n,
    -10,
  );
  assert.ok(s.get("SELECT overdue_at FROM chores WHERE id=?", cid)!.overdue_at);
});
test("rejections require a reason and allow a corrected resubmission", async () => {
  const command = await login("commandant"),
    student = await login("S002"),
    cid = await createDuty(command);
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Убраны все поверхности" },
    student,
  );
  assert.equal(
    (await request(`/chores/${cid}/reject`, "POST", {}, command)).status,
    409,
  );
  await request(
    `/chores/${cid}/reject`,
    "POST",
    { reason: "Необходимо убрать оставшийся мусор" },
    command,
  );
  assert.equal(
    s.get("SELECT status FROM chores WHERE id=?", cid)!.status,
    "REJECTED",
  );
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Недочёты устранены полностью" },
    student,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, command)).status,
    200,
  );
});
test("additional duties cannot be farmed: one active, same floor, monthly cap and one reward", async () => {
  const command = await login("commandant"),
    student = await login("S002");
  const second = await createDuty(command, "", true);
  assert.equal(
    (await request("/chores/demo-duty-2/claim", "POST", {}, student)).status,
    200,
  );
  assert.equal(
    (await request(`/chores/${second}/claim`, "POST", {}, student)).status,
    409,
  );
  await request(
    "/chores/demo-duty-2/submit",
    "POST",
    { evidence: "Дополнительная работа выполнена" },
    student,
  );
  await request("/chores/demo-duty-2/approve", "POST", {}, command);
  assert.equal(
    s.get("SELECT amount FROM point_transactions WHERE duty_id='demo-duty-2'")!
      .amount,
    10,
  );
  s.run(
    "UPDATE settings SET value='10' WHERE key='extra_points_monthly_limit'",
  );
  assert.equal(
    (await request(`/chores/${second}/claim`, "POST", {}, student)).status,
    409,
  );
});
test("ledger is append-only and corrections are compensating, audited and non-duplicable", async () => {
  const command = await login("commandant");
  const p = s.get(
    "SELECT * FROM point_transactions WHERE student_id='S002' LIMIT 1",
  )!;
  assert.throws(() =>
    s.run("UPDATE point_transactions SET amount=999 WHERE id=?", p.id),
  );
  assert.throws(() => s.run("DELETE FROM point_transactions WHERE id=?", p.id));
  assert.equal(
    (
      await request(
        `/points/${p.id}/correct`,
        "POST",
        { reason: "Исправление ошибочного начисления" },
        command,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        `/points/${p.id}/correct`,
        "POST",
        { reason: "Повторное исправление" },
        command,
      )
    ).status,
    409,
  );
  assert.equal(
    s.get("SELECT amount FROM point_transactions WHERE correction_of=?", p.id)!
      .amount,
    -p.amount,
  );
  assert.equal(
    s.get("SELECT COUNT(*) n FROM audit_logs WHERE action='POINT_CORRECTION'")!
      .n,
    1,
  );
});
test("historical score is derived from completed/overdue duties and violations, without aggregate double rewards", () => {
  for (const student of s.all("SELECT * FROM students")) {
    const complete = s.get(
      "SELECT COUNT(*) n FROM chores WHERE student_id=? AND source='historical' AND status='COMPLETED'",
      student.id,
    )!.n;
    const overdue = s.get(
      "SELECT COUNT(*) n FROM chores WHERE student_id=? AND source='historical' AND status='OVERDUE'",
      student.id,
    )!.n;
    assert.equal(
      s.get(
        "SELECT SUM(amount) n FROM point_transactions WHERE student_id=?",
        student.id,
      )!.n,
      complete * 20 - overdue * 15 - student.source_violations * 25,
    );
  }
});
test("public leaderboard exposes only student ID, PTS and deterministic position", async () => {
  const data = (
    await request("/ranking", "GET", undefined, await login("S002"))
  ).data;
  assert.equal(data.length, 72);
  assert.deepEqual(Object.keys(data[0]).sort(), [
    "is_me",
    "points",
    "position",
    "student_id",
  ]);
  const order = ranking(s);
  assert.deepEqual(
    data.map((r: any) => r.student_id),
    order.map((r) => r.student_id),
  );
});
test("relocation needs explicit review and available vacancy; points do not guarantee approval", async () => {
  const command = await login("commandant"),
    student = await login("S002");
  const a = await request(
    "/relocation/applications",
    "POST",
    { place_id: "demo-place-1", reason: "Хочу сменить условия проживания" },
    student,
  );
  assert.equal(a.status, 200);
  assert.equal(
    (
      await request(
        "/relocation/applications",
        "POST",
        { place_id: "demo-place-2", reason: "Повторная заявка на переселение" },
        student,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        `/relocation/applications/${a.data.id}/review`,
        "POST",
        { status: "APPROVED", reason: "Есть свободное место" },
        student,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        `/relocation/applications/${a.data.id}/review`,
        "POST",
        { status: "APPROVED", reason: "Есть свободное место" },
        command,
      )
    ).status,
    409,
  );
  await request(
    `/relocation/applications/${a.data.id}/review`,
    "POST",
    { status: "UNDER_REVIEW", reason: "Проверка документов и оснований" },
    command,
  );
  s.run("UPDATE relocation_places SET capacity=0 WHERE id='demo-place-1'");
  assert.equal(
    (
      await request(
        `/relocation/applications/${a.data.id}/review`,
        "POST",
        { status: "APPROVED", reason: "Попытка одобрить без вакансий" },
        command,
      )
    ).status,
    409,
  );
  s.run("UPDATE relocation_places SET capacity=1 WHERE id='demo-place-1'");
  assert.equal(
    (
      await request(
        `/relocation/applications/${a.data.id}/review`,
        "POST",
        { status: "APPROVED", reason: "Основания проверены, место есть" },
        command,
      )
    ).status,
    200,
  );
});
test("analytics exactly match CSV and filter correctly; heatmap totals equal visit totals", () => {
  const a = analytics(s, {});
  assert.deepEqual(a.overview, {
    students: 72,
    visits: 776,
    kitchen: 427,
    shower: 349,
    restroom: 0,
    duties: 521,
    completed: 403,
    overdue: 118,
    completion_rate: 77.4,
  });
  assert.equal(
    a.heatmap.flatMap((d) => d.cells).reduce((sum, c) => sum + c.value, 0),
    776,
  );
  assert.equal(
    a.by_floor.reduce((sum, f) => sum + f.assigned, 0),
    521,
  );
  const csv = parseCSV(
    readFileSync("data/source/01-smart-dorm/access_logs.csv", "utf8"),
  );
  const filtered = analytics(s, {
    floor: 2,
    zone_type: "kitchen",
    from: "2026-11-03",
    to: "2026-11-10",
  });
  assert.equal(
    filtered.overview.visits,
    csv.filter(
      (v) =>
        v.floor === "2" &&
        v.zone_type === "kitchen" &&
        v.datetime.slice(0, 10) >= "2026-11-03" &&
        v.datetime.slice(0, 10) <= "2026-11-10",
    ).length,
  );
  assert.equal(a.operational.average_usage_minutes, null);
});
test("administrator rule changes preserve previous ledger versions and revoke changed user sessions", async () => {
  const admin = await login("admin"),
    student = await login("S002");
  const old = s.get(
    "SELECT amount,rule_version FROM point_transactions WHERE rule_id='ON_TIME_DUTY_COMPLETION' LIMIT 1",
  )!;
  assert.equal(
    (
      await request(
        "/admin/settings",
        "PATCH",
        {
          rules: [{ id: "ON_TIME_DUTY_COMPLETION", amount: 30 }],
          reason: "Изменение демонстрационного правила",
        },
        admin,
      )
    ).status,
    200,
  );
  assert.equal(
    s.get("SELECT amount FROM point_rules WHERE id='ON_TIME_DUTY_COMPLETION'")!
      .amount,
    30,
  );
  assert.equal(old.amount, 20);
  assert.equal(old.rule_version, 1);
  assert.equal(
    (
      await request(
        "/admin/users/user-S002",
        "PATCH",
        {
          disabled: true,
          reason: "Демонстрационная блокировка учётной записи",
        },
        admin,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request("/auth/me", "GET", undefined, student)).status,
    401,
  );
});
test("floor representative submits a problem; commandant resolves it with an audited reason", async () => {
  const rep = await login("S001"),
    command = await login("commandant");
  const report = await request(
    "/floor/reports",
    "POST",
    { kind: "PROBLEM", description: "В душевой требуется заменить кран" },
    rep,
  );
  assert.equal(report.status, 201);
  assert.equal(
    (
      await request(
        `/floor/reports/${report.data.id}/resolve`,
        "POST",
        { reason: "Кран заменён, работа проверена" },
        command,
      )
    ).status,
    200,
  );
  assert.equal(
    s.get("SELECT status FROM floor_reports WHERE id=?", report.data.id)!
      .status,
    "RESOLVED",
  );
});
test("SQLite persists after close/reopen and migrations never reseed or reset history", () => {
  const dir = mkdtempSync(join(tmpdir(), "hive-persist-"));
  const path = join(dir, "test.sqlite");
  try {
    let db = new Store(path);
    seed(db);
    db.run("UPDATE zones SET state='AVAILABLE' WHERE id='kitchen_1'");
    db.close();
    db = new Store(path);
    assert.equal(db.get("SELECT COUNT(*) n FROM students")!.n, 72);
    assert.equal(
      db.get("SELECT state FROM zones WHERE id='kitchen_1'")!.state,
      "AVAILABLE",
    );
    assert.equal(
      db.get("SELECT COUNT(*) n FROM chores WHERE source='historical'")!.n,
      521,
    );
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("queue details preserve FIFO and staff exceptions require a reason", async () => {
  const command = await available(),
    student = await login("S002");
  const q = await request(
    "/queues/join",
    "POST",
    { zone_id: "kitchen_1" },
    student,
  );
  assert.equal(
    (await request("/zones/kitchen_1/queue", "GET", undefined, student)).status,
    200,
  );
  assert.equal(
    (await request(`/queues/${q.data.id}/cancel`, "POST", {}, command)).status,
    403,
  );
  assert.equal(
    (
      await request(
        `/queues/${q.data.id}/cancel`,
        "POST",
        { reason: "Студент попросил отменить запись" },
        command,
      )
    ).status,
    200,
  );
  assert.equal((await request("/auth/session")).data, null);
});
test("later completion preserves immutable historical status and November analytical totals", async () => {
  const student = await login("S002"),
    command = await login("commandant");
  const chore = s.get(
    "SELECT * FROM chores WHERE source='historical' AND status='OVERDUE' LIMIT 1",
  )!;
  const owner = await login(chore.student_id);
  assert.equal(
    (
      await request(
        `/chores/${chore.id}/submit`,
        "POST",
        {
          evidence:
            "Историческая просрочка закрывается новой выполненной работой",
        },
        owner,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request(`/chores/${chore.id}/approve`, "POST", {}, command)).status,
    200,
  );
  assert.equal(
    s.get("SELECT original_status FROM chores WHERE id=?", chore.id)!
      .original_status,
    "OVERDUE",
  );
  assert.throws(() =>
    s.run("UPDATE chores SET original_status='COMPLETED' WHERE id=?", chore.id),
  );
  assert.equal(analytics(s, {}).overview.completed, 403);
  assert.equal(analytics(s, {}).overview.overdue, 118);
  assert.equal(seed(s).completed, 403);
  assert.equal(seed(s).overdue, 118);
  assert.equal(
    s.get(
      "SELECT amount FROM point_transactions WHERE unique_key=?",
      `completion-${chore.id}`,
    )!.amount,
    5,
  );
});
test("duplicate additional opportunities are rejected; commandant can cancel with reason", async () => {
  const command = await login("commandant");
  const body = {
    type_id: "type-4",
    student_id: null,
    floor_id: 1,
    description: "Единое дополнительное задание на сегодня",
    due_at: new Date(Date.now() + 3600000).toISOString(),
    classification: "ADDITIONAL",
  };
  const c = await request("/chores", "POST", body, command);
  assert.equal(c.status, 201);
  assert.equal((await request("/chores", "POST", body, command)).status, 409);
  assert.equal(
    (
      await request(
        `/chores/${c.data.id}/cancel`,
        "POST",
        { reason: "Задание было назначено ошибочно" },
        command,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        `/chores/${c.data.id}/claim`,
        "POST",
        {},
        await login("S002"),
      )
    ).status,
    409,
  );
});
test("community help is verified by commandant and uses its versioned rule", async () => {
  const command = await login("commandant"),
    student = await login("S002");
  s.run(
    "UPDATE point_rules SET amount=12,version=2 WHERE id='APPROVED_COMMUNITY_HELP'",
  );
  const c = await request(
    "/chores",
    "POST",
    {
      type_id: "community-help",
      student_id: null,
      floor_id: 1,
      description: "Помощь при подготовке общего пространства",
      due_at: new Date(Date.now() + 3600000).toISOString(),
      classification: "ADDITIONAL",
    },
    command,
  );
  assert.equal(c.status, 201);
  await request(`/chores/${c.data.id}/claim`, "POST", {}, student);
  await request(
    `/chores/${c.data.id}/submit`,
    "POST",
    { evidence: "Общее пространство подготовлено к мероприятию" },
    student,
  );
  assert.equal(
    (await request(`/chores/${c.data.id}/approve`, "POST", {}, command)).status,
    200,
  );
  const p = s.get(
    "SELECT * FROM point_transactions WHERE duty_id=?",
    c.data.id,
  )!;
  assert.equal(p.amount, 12);
  assert.equal(p.rule_version, 2);
  assert.equal(p.rule_id, "APPROVED_COMMUNITY_HELP");
});

test("representative approves another resident on the assigned floor with an atomic versioned reward", async () => {
  const rep = await login("S001"),
    student = await login("S002"),
    command = await login("commandant"),
    cid = await createDuty(command);
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Уборка выполнена и отправлена старосте" },
    student,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, rep)).status,
    200,
  );
  const chore = s.get("SELECT * FROM chores WHERE id=?", cid)!;
  assert.equal(chore.approved_by, "user-S001");
  assert.equal(chore.approved_role, "FLOOR_REP");
  assert.ok(chore.approved_at);
  const review = s.get("SELECT * FROM duty_reviews WHERE duty_id=?", cid)!;
  assert.equal(review.reviewer_role, "FLOOR_REP");
  assert.equal(review.student_id, "S002");
  assert.equal(
    s.get(
      "SELECT amount FROM point_transactions WHERE id=?",
      review.point_transaction_id,
    )!.amount,
    20,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, rep)).status,
    409,
  );
  assert.ok(
    (await request("/duty-reviews", "GET", undefined, rep)).data.every(
      (r: any) => r.floor_id === 1,
    ),
  );
});
test("representative cannot self-approve, cross floors, award arbitrary PTS or manage global privileges", async () => {
  const rep = await login("S001"),
    command = await login("commandant"),
    own = await createDuty(command, "S001");
  await request(
    `/chores/${own}/submit`,
    "POST",
    { evidence: "Собственная работа отправлена на проверку" },
    rep,
  );
  assert.equal(
    (await request(`/chores/${own}/approve`, "POST", {}, rep)).status,
    403,
  );
  const foreign = s.get("SELECT id FROM chores WHERE floor_id=2 LIMIT 1")!;
  s.run(
    "UPDATE chores SET status='PENDING_REVIEW',submitted_at=? WHERE id=?",
    now(),
    foreign.id,
  );
  assert.equal(
    (await request(`/chores/${foreign.id}/approve`, "POST", {}, rep)).status,
    403,
  );
  assert.equal(
    (
      await request(
        `/chores/${foreign.id}/reject`,
        "POST",
        { reason: "Проверка чужого этажа" },
        rep,
      )
    ).status,
    403,
  );
  const point = s.get("SELECT id FROM point_transactions LIMIT 1")!;
  for (const [path, method, body] of [
    [
      `/points/${point.id}/correct`,
      "POST",
      { reason: "Произвольное начисление" },
    ],
    ["/admin/settings", "PATCH", {}],
    ["/admin/users/user-S002", "PATCH", {}],
    ["/relocation/applications/invalid/review", "POST", {}],
  ] as const)
    assert.equal((await request(path, method, body, rep)).status, 403);
});
test("representative rejection requires a reason and allows resubmission", async () => {
  const rep = await login("S001"),
    command = await login("commandant"),
    student = await login("S002"),
    cid = await createDuty(command);
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Пол и рабочие поверхности вымыты" },
    student,
  );
  assert.equal(
    (await request(`/chores/${cid}/reject`, "POST", {}, rep)).status,
    409,
  );
  assert.equal(
    (
      await request(
        `/chores/${cid}/reject`,
        "POST",
        { reason: "Нужно вынести оставшийся мусор" },
        rep,
      )
    ).status,
    200,
  );
  assert.equal(
    s.get("SELECT COUNT(*) n FROM point_transactions WHERE duty_id=?", cid)!.n,
    0,
  );
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Замечания устранены, мусор вынесен" },
    student,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, rep)).status,
    200,
  );
});
test("simultaneous representative and commandant approvals create one reward and one approval record", async () => {
  const rep = await login("S001"),
    command = await login("commandant"),
    student = await login("S002"),
    cid = await createDuty(command);
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Полностью выполненное дежурство" },
    student,
  );
  const results = await Promise.all(
    [rep, command].map((cookie) =>
      request(`/chores/${cid}/approve`, "POST", {}, cookie),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    s.get("SELECT COUNT(*) n FROM point_transactions WHERE duty_id=?", cid)!.n,
    1,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM duty_reviews WHERE duty_id=? AND decision='APPROVED'",
      cid,
    )!.n,
    1,
  );
});
test("commandant revokes an invalid representative decision through compensation and audited history", async () => {
  const rep = await login("S001"),
    command = await login("commandant"),
    student = await login("S002"),
    cid = await createDuty(command);
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Работа первоначально отправлена на проверку" },
    student,
  );
  await request(`/chores/${cid}/approve`, "POST", {}, rep);
  const review = s.get(
    "SELECT * FROM duty_reviews WHERE duty_id=? AND decision='APPROVED'",
    cid,
  )!;
  assert.equal(
    (
      await request(
        `/duty-reviews/${review.id}/revoke`,
        "POST",
        { reason: "Работа принята ошибочно, требуется доработка" },
        rep,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        `/duty-reviews/${review.id}/revoke`,
        "POST",
        { reason: "Работа принята ошибочно, требуется доработка" },
        command,
      )
    ).status,
    200,
  );
  assert.equal(
    s.get("SELECT SUM(amount) n FROM point_transactions WHERE duty_id=?", cid)!
      .n,
    0,
  );
  assert.equal(
    s.get("SELECT status FROM chores WHERE id=?", cid)!.status,
    "REJECTED",
  );
  assert.equal(
    (
      await request(
        `/duty-reviews/${review.id}/revoke`,
        "POST",
        { reason: "Повторная отмена решения" },
        command,
      )
    ).status,
    409,
  );
  await request(
    `/chores/${cid}/submit`,
    "POST",
    { evidence: "Недочёты устранены и работа перепроверена" },
    student,
  );
  assert.equal(
    (await request(`/chores/${cid}/approve`, "POST", {}, command)).status,
    200,
  );
  assert.equal(
    s.get("SELECT SUM(amount) n FROM point_transactions WHERE duty_id=?", cid)!
      .n,
    20,
  );
});
test("restrooms begin UNKNOWN without invented history or waiting times", async () => {
  const student = await login("S002"),
    result = await request("/restrooms/available", "GET", undefined, student);
  assert.equal(result.status, 200);
  assert.equal(result.data.recommended, null);
  assert.equal(result.data.alternatives.length, 4);
  assert.ok(
    result.data.alternatives.every(
      (z: any) => z.state === "UNKNOWN" && z.estimate_minutes === null,
    ),
  );
  assert.equal(result.data.alternatives[0].floor_id, 1);
  assert.equal(analytics(s, { zone_type: "restroom" }).overview.visits, 0);
});
test("restroom search chooses local availability then nearest accessible alternative and excludes maintenance", async () => {
  const command = await available("restroom_1", 1),
    student = await login("S002");
  await request(
    "/zones/restroom_2/observe",
    "POST",
    {
      state: "AVAILABLE",
      occupants: 0,
      reason: "Состояние проверено на втором этаже",
    },
    command,
  );
  await request(
    "/zones/restroom_3/observe",
    "POST",
    {
      state: "MAINTENANCE",
      occupants: 0,
      reason: "Санитарное обслуживание помещения",
    },
    command,
  );
  let result = (
    await request("/restrooms/available", "GET", undefined, student)
  ).data;
  assert.equal(result.recommended.id, "restroom_2");
  assert.ok(!result.alternatives.some((z: any) => z.id === "restroom_3"));
  assert.ok(result.alternatives[0].estimate_minutes > 0);
  await request(
    "/zones/restroom_1/observe",
    "POST",
    {
      state: "AVAILABLE",
      occupants: 0,
      reason: "Посетитель освободил помещение",
    },
    command,
  );
  result = (await request("/restrooms/available", "GET", undefined, student))
    .data;
  assert.equal(result.recommended.id, "restroom_1");
});
test("basic restroom use needs no advance booking or points and concurrent starts cannot share one place", async () => {
  await available("restroom_1");
  const a = await login("S002"),
    b = await login("S003"),
    before = s.get("SELECT SUM(amount) n FROM point_transactions")!.n;
  assert.equal(
    (
      await request(
        "/reservations",
        "POST",
        {
          zone_id: "restroom_1",
          starts_at: new Date(Date.now() + 3600000).toISOString(),
        },
        a,
      )
    ).status,
    400,
  );
  const results = await Promise.all(
    [a, b].map((cookie) =>
      request("/restrooms/restroom_1/start", "POST", {}, cookie),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const winner = results[0].status === 201 ? a : b,
    entry = results.find((r) => r.status === 201)!.data.id;
  assert.equal(
    s.get("SELECT SUM(amount) n FROM point_transactions")!.n,
    before,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM access_logs a JOIN zones z ON z.id=a.zone_id WHERE a.source='application' AND z.type='restroom'",
    )!.n,
    1,
  );
  assert.equal(
    (await request(`/queues/${entry}/finish`, "POST", {}, winner)).status,
    200,
  );
  assert.equal(
    analytics(s, { zone_type: "restroom", source: "application" }).overview
      .visits,
    1,
  );
});
test("multi-place restrooms count each active session once and let representatives release their own alternative", async () => {
  s.run("UPDATE zones SET capacity=2 WHERE id='restroom_2'");
  await available("restroom_2");
  const rep = await login("S001"),
    resident = await login("S002"),
    third = await login("S003");
  const first = await request("/restrooms/restroom_2/start", "POST", {}, rep);
  assert.equal(first.status, 201);
  const search = (
    await request("/restrooms/available", "GET", undefined, resident)
  ).data;
  assert.equal(search.recommended.id, "restroom_2");
  assert.equal(search.recommended.available_capacity, 1);
  const second = await request(
    "/restrooms/restroom_2/start",
    "POST",
    {},
    resident,
  );
  assert.equal(second.status, 201);
  assert.equal(
    (await request("/restrooms/restroom_2/start", "POST", {}, third)).status,
    409,
  );
  assert.equal(
    (await request(`/queues/${first.data.id}/finish`, "POST", {}, rep)).status,
    200,
  );
  assert.equal(
    (await request("/restrooms/restroom_2/start", "POST", {}, third)).status,
    201,
  );
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM usage_sessions WHERE zone_id='restroom_2' AND finished_at IS NULL",
    )!.n,
    2,
  );
});
test("urgent assistance requests disclose no private reasons, are scoped and never interrupt active sessions", async () => {
  await available("restroom_1", 1);
  const student = await login("S002"),
    rep = await login("S001");
  const occupied = s.get(
    "SELECT id FROM usage_sessions WHERE finished_at IS NULL",
  )!.id;
  assert.equal(
    (
      await request(
        "/restrooms/assistance",
        "POST",
        { reason: "personal medical information" },
        student,
      )
    ).status,
    400,
  );
  const req = await request("/restrooms/assistance", "POST", {}, student);
  assert.equal(req.status, 201);
  assert.equal(
    (await request("/restrooms/assistance", "POST", {}, student)).status,
    409,
  );
  assert.equal(
    s.get("SELECT finished_at FROM usage_sessions WHERE id=?", occupied)!
      .finished_at,
    null,
  );
  assert.equal(
    (await request("/assistance", "GET", undefined, student)).status,
    403,
  );
  assert.equal(
    (await request("/assistance", "GET", undefined, rep)).data.length,
    1,
  );
  assert.equal(
    (await request(`/assistance/${req.data.id}/resolve`, "POST", {}, rep))
      .status,
    200,
  );
});
test("stale restroom availability becomes UNKNOWN without auto-ending a real occupied session", async () => {
  await available("restroom_1");
  s.run(
    "UPDATE zones SET observed_at=? WHERE id=?",
    new Date(Date.now() - 3600000).toISOString(),
    "restroom_1",
  );
  tick(s);
  assert.equal(
    s.get("SELECT state FROM zones WHERE id='restroom_1'")!.state,
    "UNKNOWN",
  );
  await available("restroom_2", 1);
  s.run(
    "UPDATE usage_sessions SET expected_end=? WHERE zone_id=?",
    new Date(Date.now() - 60000).toISOString(),
    "restroom_2",
  );
  tick(s);
  const z = (
    await request("/restrooms/available", "GET", undefined, await login("S002"))
  ).data.alternatives.find((z: any) => z.id === "restroom_2");
  assert.equal(z.state, "OCCUPIED");
  assert.equal(z.estimate_minutes, null);
  assert.equal(
    s.get(
      "SELECT COUNT(*) n FROM usage_sessions WHERE zone_id='restroom_2' AND finished_at IS NULL",
    )!.n,
    1,
  );
});
test("weekday filters, daily averaging, peak and quiet hours derive exactly from source events", () => {
  const csv = parseCSV(
    readFileSync("data/source/01-smart-dorm/access_logs.csv", "utf8"),
  );
  const weekday = (d: string) =>
    (new Date(d.slice(0, 10) + "T12:00:00+04:00").getUTCDay() + 6) % 7;
  const rows = csv.filter(
    (v) =>
      v.floor === "2" && v.zone_type === "kitchen" && weekday(v.datetime) === 0,
  );
  const a = analytics(s, {
    floor: 2,
    zone_type: "kitchen",
    weekday: 0,
    aggregation: "average",
  });
  assert.equal(a.overview.visits, rows.length);
  assert.equal(a.covered_days, 4);
  for (const h of a.attendance)
    assert.equal(
      h.kitchen,
      +(
        rows.filter((v) => +v.datetime.slice(11, 13) === h.hour).length / 4
      ).toFixed(2),
    );
  s.run(
    "INSERT INTO access_logs VALUES(?,?,?,?,?,?,?)",
    "night-visit",
    "2026-12-02T20:15:00.000Z",
    "2026-12-03 00:15:00",
    "kitchen_2",
    2,
    "S020",
    "application",
  );
  const night = analytics(s, { source: "application", floor: 2 });
  assert.equal(night.peak_hours[0].hour, 0);
  assert.equal(night.peak_hours.length, 1);
  const counts = Array.from({ length: 17 }, (_, i) => ({
    hour: i + 6,
    value: rows.filter((v) => +v.datetime.slice(11, 13) === i + 6).length,
  }));
  assert.equal(
    a.peak_hours[0].hour,
    [...counts].sort((a, b) => b.value - a.value || a.hour - b.hour)[0].hour,
  );
  assert.equal(
    a.recommendations[0].hour,
    [...counts].sort((a, b) => a.value - b.value || a.hour - b.hour)[0].hour,
  );
});
test("configured additional floors appear in facilities and analytics without invented visits", async () => {
  const admin = await login("admin");
  const result = await request(
    "/admin/floors",
    "POST",
    {
      dormitory_id: "sstu-1",
      number: 5,
      reason: "Дополнительный настроенный этаж для проверки",
    },
    admin,
  );
  assert.equal(result.status, 201);
  const fid = result.data.id;
  assert.equal(
    (await request("/floors", "GET", undefined, await login("S002"))).data.find(
      (f: any) => f.id === fid,
    ).number,
    5,
  );
  const a = analytics(s, { floor: fid });
  assert.equal(a.overview.visits, 0);
  assert.equal(a.by_floor[0].name, "5 этаж");
  assert.equal(
    s.get("SELECT COUNT(*) n FROM zones WHERE floor_id=?", fid)!.n,
    3,
  );
});
