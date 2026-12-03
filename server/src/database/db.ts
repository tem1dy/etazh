import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";

export type Row = Record<string, any>;
export const now = () => new Date().toISOString();
export const id = (prefix = "") => prefix + randomUUID();
export class Store {
  db: DatabaseSync;
  constructor(path = process.env.DATABASE_PATH || "data/hive-dorm.sqlite") {
    if (path !== ":memory:")
      mkdirSync(dirname(resolve(path)), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(
      "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;",
    );
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)",
    );
    for (const file of readdirSync(new URL("./", import.meta.url))
      .filter((f) => /^\d+.*\.sql$/.test(f))
      .sort()) {
      const version = Number(file.split("_")[0]);
      if (
        !this.get("SELECT version FROM migrations WHERE version=?", version)
      ) {
        // SQLite table rebuilds require foreign keys to be disabled outside BEGIN.
        const rebuild = version === 4;
        if (rebuild) this.db.exec("PRAGMA foreign_keys=OFF");
        try {
          this.tx(() => {
            this.db.exec(
              readFileSync(new URL("./" + file, import.meta.url), "utf8"),
            );
            this.run("INSERT INTO migrations VALUES(?,?)", version, now());
            if (this.all("PRAGMA foreign_key_check").length)
              throw new Error("Migration failed foreign-key validation");
          });
        } finally {
          if (rebuild) this.db.exec("PRAGMA foreign_keys=ON");
        }
      }
    }
  }
  run(sql: string, ...args: any[]) {
    return this.db.prepare(sql).run(...args);
  }
  get(sql: string, ...args: any[]): Row | undefined {
    return this.db.prepare(sql).get(...args);
  }
  all(sql: string, ...args: any[]): Row[] {
    return this.db.prepare(sql).all(...args);
  }
  tx<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      this.db.exec("COMMIT");
      return value;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  setting(key: string) {
    return Number(
      this.get("SELECT value FROM settings WHERE key=?", key)?.value || 0,
    );
  }
  audit(
    actor: string | null,
    action: string,
    entity: string,
    entityId: string | null,
    details: unknown,
  ) {
    this.run(
      "INSERT INTO audit_logs VALUES(?,?,?,?,?,?,?)",
      id(),
      actor,
      action,
      entity,
      entityId,
      JSON.stringify(details),
      now(),
    );
  }
  notifyStudent(student: string, title: string, body: string, href: string) {
    const user = this.get("SELECT id FROM users WHERE student_id=?", student);
    if (user)
      this.run(
        "INSERT INTO notifications VALUES(?,?,?,?,?,?,NULL)",
        id(),
        user.id,
        title,
        body,
        href,
        now(),
      );
  }
  award(
    student: string,
    ruleId: string,
    uniqueKey: string,
    duty: string | null = null,
    violation: string | null = null,
    actor: string | null = null,
  ) {
    const rule = this.get("SELECT * FROM point_rules WHERE id=?", ruleId)!;
    this.run(
      "INSERT OR IGNORE INTO point_transactions(id,student_id,amount,reason,duty_id,violation_id,rule_id,rule_version,created_at,actor_id,process,unique_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
      id(),
      student,
      rule.amount,
      ruleId,
      duty,
      violation,
      ruleId,
      rule.version,
      now(),
      actor,
      actor ? null : "system",
      uniqueKey,
    );
  }
  close() {
    this.db.close();
  }
}
