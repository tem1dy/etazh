import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { hashSync } from "bcryptjs";
import { Store, now } from "./db.ts";

export function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(cell.replace(/\r$/, ""));
      cell = "";
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw new Error("Unclosed CSV quote");
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  const headers = rows.shift()!;
  return rows.map((r, i) => {
    if (r.length !== headers.length)
      throw new Error(`Invalid CSV row ${i + 2}`);
    return Object.fromEntries(headers.map((h, j) => [h, r[j]]));
  });
}
function findSource(dir: string): string {
  if (existsSync(join(dir, "students.csv"))) return dir;
  for (const entry of readdirSync(dir, { withFileTypes: true }))
    if (entry.isDirectory() && entry.name !== "__MACOSX") {
      try {
        return findSource(join(dir, entry.name));
      } catch {}
    }
  throw new Error(
    "Place the unmodified source CSVs and README.txt in data/source (or a subdirectory).",
  );
}
export function seed(store: Store, sourceDir = "data/source", demo = true) {
  const dir = findSource(sourceDir);
  // Read the source contract before interpreting fields.
  readFileSync(join(dir, "README.txt"), "utf8");
  const csv = (name: string) =>
    parseCSV(readFileSync(join(dir, name + ".csv"), "utf8"));
  const students = csv("students"),
    visits = csv("access_logs"),
    chores = csv("chores_schedule");
  const password = hashSync(process.env.DEMO_PASSWORD || "HiveDemo!2026", 10);
  const typeNames = [
    "Уборка кухни",
    "Уборка душевой",
    "Мытьё пола",
    "Вынос мусора",
  ];
  const types = Object.fromEntries(
    typeNames.map((name, i) => [name, `type-${i + 1}`]),
  );
  const rules = {
    ON_TIME_DUTY_COMPLETION: 20,
    ADDITIONAL_DUTY_COMPLETION: 10,
    OVERDUE_DUTY: -15,
    LATE_DUTY_COMPLETION: 5,
    CONFIRMED_VIOLATION: -25,
    APPROVED_COMMUNITY_HELP: 10,
  };
  store.tx(() => {
    store.run(
      "INSERT OR IGNORE INTO dormitories VALUES(?,?,0)",
      "sstu-1",
      "Общежитие СГТУ",
    );
    for (let floor = 1; floor <= 4; floor++)
      store.run(
        "INSERT OR IGNORE INTO floors VALUES(?,?,?)",
        floor,
        "sstu-1",
        floor,
      );
    for (const floor of store.all("SELECT id,number FROM floors"))
      store.run(
        "INSERT OR IGNORE INTO zones(id,floor_id,type,name,capacity,state,source) VALUES(?,?,'restroom',?,1,'UNKNOWN','application')",
        `restroom_${floor.id}`,
        floor.id,
        `Туалет · ${floor.number} этаж`,
      );
    for (const [key, value] of Object.entries({
      shower_minutes: 15,
      kitchen_minutes: 20,
      confirmation_minutes: 5,
      extra_points_monthly_limit: 40,
      extra_active_limit: 1,
    }))
      store.run(
        "INSERT OR IGNORE INTO settings VALUES(?,?)",
        key,
        String(value),
      );
    for (const [key, value] of Object.entries(rules))
      store.run(
        "INSERT OR IGNORE INTO point_rules VALUES(?,?,1,?)",
        key,
        value,
        now(),
      );
    store.run(
      "INSERT OR IGNORE INTO chore_types VALUES(?,?,1)",
      "community-help",
      "Помощь общежитию",
    );
    for (const [name, type] of Object.entries(types))
      store.run("INSERT OR IGNORE INTO chore_types VALUES(?,?,1)", type, name);
    for (const s of students) {
      if (
        !/^S\d+$/.test(s.student_id) ||
        ![1, 2, 3, 4].includes(+s.floor) ||
        +s.gpa < 0 ||
        +s.gpa > 5 ||
        !Number.isInteger(+s.violations_count)
      )
        throw new Error("Invalid student " + s.student_id);
      store.run(
        "INSERT OR IGNORE INTO rooms VALUES(?,?,?)",
        `${s.floor}-${s.room}`,
        +s.floor,
        s.room,
      );
      store.run(
        "INSERT OR IGNORE INTO students VALUES(?,?,?,?,?,?,?)",
        s.student_id,
        +s.floor,
        `${s.floor}-${s.room}`,
        +s.gpa,
        +s.violations_count,
        +s.chores_completed_pct,
        "historical",
      );
      store.run(
        "INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?,0,?)",
        `user-${s.student_id}`,
        s.student_id,
        password,
        s.student_id === students.find((st) => st.floor === "1")!.student_id
          ? "FLOOR_REP"
          : "STUDENT",
        s.student_id,
        s.student_id === students.find((st) => st.floor === "1")!.student_id
          ? 1
          : null,
        now(),
      );
      for (let i = 1; i <= +s.violations_count; i++) {
        const vid = `history-violation-${s.student_id}-${i}`;
        store.run(
          "INSERT OR IGNORE INTO violations VALUES(?,?,?,NULL,NULL,?)",
          vid,
          s.student_id,
          "Нарушение из исходного набора; подробности отсутствуют",
          "historical",
        );
        store.award(s.student_id, "CONFIRMED_VIOLATION", vid, null, vid);
      }
    }
    for (const v of visits) {
      if (!["kitchen", "shower"].includes(v.zone_type))
        throw new Error("Invalid zone type");
      store.run(
        "INSERT OR IGNORE INTO zones(id,floor_id,type,name) VALUES(?,?,?,?)",
        v.zone_id,
        +v.floor,
        v.zone_type,
        `${v.zone_type === "kitchen" ? "Кухня" : "Душевая"} · ${v.floor} этаж`,
      );
      const local = v.datetime.replace(" ", "T");
      const timestamp = new Date(local + "+04:00").toISOString();
      const key = createHash("sha256").update(JSON.stringify(v)).digest("hex");
      // Include occurrence index so legitimate identical source rows are preserved.
      const occurrence = visits
        .slice(0, visits.indexOf(v))
        .filter((p) => JSON.stringify(p) === JSON.stringify(v)).length;
      store.run(
        "INSERT OR IGNORE INTO access_logs VALUES(?,?,?,?,?,?,?)",
        `history-${key}-${occurrence}`,
        timestamp,
        v.datetime,
        v.zone_id,
        +v.floor,
        v.student_id || null,
        "historical",
      );
    }
    for (const c of chores) {
      const status =
        c.status === "Выполнено"
          ? "COMPLETED"
          : c.status === "Просрочено"
            ? "OVERDUE"
            : null;
      if (!status || !types[c.chore_type])
        throw new Error("Unrecognized historical duty");
      const student = store.get(
        "SELECT * FROM students WHERE id=?",
        c.student_id,
      )!;
      const due = new Date(c.due_date + "T23:59:59+04:00").toISOString();
      store.run(
        "INSERT OR IGNORE INTO chores(id,student_id,type_id,floor_id,description,due_at,classification,status,overdue_at,source) VALUES(?,?,?,?,?,?,?,?,?,?)",
        c.chore_id,
        c.student_id,
        types[c.chore_type],
        student.floor_id,
        "Исходные данные · ноябрь 2026",
        due,
        "MANDATORY",
        status,
        status === "OVERDUE" ? due : null,
        "historical",
      );
      store.run(
        "UPDATE chores SET original_status=COALESCE(original_status,?) WHERE id=? AND source='historical'",
        status,
        c.chore_id,
      );
      store.award(
        c.student_id,
        status === "COMPLETED" ? "ON_TIME_DUTY_COMPLETION" : "OVERDUE_DUTY",
        `history-duty-${c.chore_id}`,
        c.chore_id,
      );
    }
    for (const [username, role] of [
      ["commandant", "COMMANDANT"],
      ["admin", "ADMIN"],
    ])
      store.run(
        "INSERT OR IGNORE INTO users VALUES(?,?,?,?,NULL,NULL,0,?)",
        username,
        username,
        password,
        role,
        now(),
      );
    if (demo) {
      store.run(
        "INSERT OR IGNORE INTO dormitories VALUES(?,?,1)",
        "demo-2",
        "Общежитие № 2 · демо",
      );
      store.run(
        "INSERT OR IGNORE INTO relocation_places VALUES(?,?,?,?,?,1)",
        "demo-place-1",
        "demo-2",
        "Место в двухместной комнате",
        "Демонстрационная вакансия. Решение принимает администрация.",
        3,
      );
      store.run(
        "INSERT OR IGNORE INTO relocation_places VALUES(?,?,?,?,?,1)",
        "demo-place-2",
        "demo-2",
        "Место в трёхместной комнате",
        "Демонстрационная вакансия. Решение принимает администрация.",
        5,
      );
      const due = new Date(Date.now() + 36 * 3600000).toISOString();
      for (const [did, student, type, classification] of [
        ["demo-duty-1", "S002", "type-1", "MANDATORY"],
        ["demo-duty-2", null, "type-4", "ADDITIONAL"],
      ] as const)
        store.run(
          "INSERT OR IGNORE INTO chores(id,student_id,type_id,floor_id,description,assigned_at,due_at,classification,status,source) VALUES(?,?,?,1,?,?,?,?,?,?)",
          did,
          student,
          type,
          "Демонстрационное задание: убрать зону и отправить отчёт.",
          now(),
          due,
          classification,
          "ASSIGNED",
          "application",
        );
      if (!store.get("SELECT 1 FROM notifications WHERE id='demo-welcome'"))
        store.run(
          "INSERT INTO notifications VALUES(?,?,?,?,?,?,NULL)",
          "demo-welcome",
          "user-S002",
          "Добро пожаловать в Этаж",
          "Очереди, дежурства и ваш PTS теперь в одном месте.",
          "/dashboard",
          now(),
        );
    }
  });
  return {
    students: store.get("SELECT COUNT(*) n FROM students")!.n,
    visits: store.get(
      "SELECT COUNT(*) n FROM access_logs WHERE source='historical'",
    )!.n,
    chores: store.get(
      "SELECT COUNT(*) n FROM chores WHERE source='historical'",
    )!.n,
    completed: store.get(
      "SELECT COUNT(*) n FROM chores WHERE source='historical' AND original_status='COMPLETED'",
    )!.n,
    overdue: store.get(
      "SELECT COUNT(*) n FROM chores WHERE source='historical' AND original_status='OVERDUE'",
    )!.n,
  };
}
