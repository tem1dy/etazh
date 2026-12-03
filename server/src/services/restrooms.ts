import { Store, now, id, type Row } from "../database/db.ts";
import { fail, requireRow, zones, activeStates } from "./operations.ts";

export function restroomSearch(s: Store, user: Row) {
  const student = requireRow(
    s.get("SELECT * FROM students WHERE id=?", user.student_id || ""),
    "Поиск доступен жителю общежития",
  );
  const floor = requireRow(
    s.get("SELECT * FROM floors WHERE id=?", student.floor_id),
  );
  const alternatives = zones(s, { ...user, role: "STUDENT" })
    .filter(
      (z) =>
        z.type === "restroom" &&
        z.dormitory_id === floor.dormitory_id &&
        z.state !== "MAINTENANCE",
    )
    .map((z): Row => ({
      ...z,
      distance: Math.abs(z.floor - floor.number),
      is_local: z.floor_id === student.floor_id,
    }))
    .sort((a, b) => a.distance - b.distance || a.floor - b.floor);
  const available = alternatives.filter(
    (z) => z.state === "AVAILABLE" && z.available_capacity > 0,
  );
  return {
    active:
      alternatives.find((z) => z.my_entry?.state === "IN_PROGRESS") || null,
    recommended: available[0] || null,
    alternatives: alternatives.slice(0, 8),
    assistance:
      s.get(
        "SELECT id,state,created_at FROM assistance_requests WHERE student_id=? AND state='OPEN'",
        student.id,
      ) || null,
  };
}
export function startRestroom(s: Store, user: Row, zoneId: string) {
  if (!user.student_id) fail(403, "Только для жителей");
  return s.tx(() => {
    const zone = requireRow(
      s.get(
        "SELECT z.*,f.dormitory_id FROM zones z JOIN floors f ON f.id=z.floor_id WHERE z.id=?",
        zoneId,
      ),
    );
    const resident = requireRow(
      s.get(
        "SELECT f.dormitory_id FROM students st JOIN floors f ON f.id=st.floor_id WHERE st.id=?",
        user.student_id,
      ),
    );
    if (zone.type !== "restroom" || zone.dormitory_id !== resident.dormitory_id)
      fail(403, "Туалет недоступен");
    if (zone.state !== "AVAILABLE")
      fail(409, "Свободное место пока не подтверждено");
    const busy = s.get(
      "SELECT COUNT(*) n FROM usage_sessions WHERE zone_id=? AND finished_at IS NULL",
      zoneId,
    )!.n;
    const queued = s.get(
      "SELECT COUNT(*) n FROM queue_entries WHERE zone_id=? AND state IN ('WAITING','CALLED','CONFIRMED')",
      zoneId,
    )!.n;
    if (busy + queued >= zone.capacity)
      fail(409, "Место уже занято. Обновите поиск.");
    if (
      s.get(
        `SELECT 1 FROM queue_entries WHERE student_id=? AND state IN ${activeStates}`,
        user.student_id,
      ) ||
      s.get(
        "SELECT 1 FROM usage_sessions WHERE student_id=? AND finished_at IS NULL",
        user.student_id,
      )
    )
      fail(409, "У вас уже есть очередь или активный сеанс");
    const qid = id(),
      timestamp = now();
    s.run(
      "INSERT INTO queue_entries(id,student_id,zone_id,state,joined_at,called_at,confirmed_at) VALUES(?,?,?,'IN_PROGRESS',?,?,?)",
      qid,
      user.student_id,
      zoneId,
      timestamp,
      timestamp,
      timestamp,
    );
    s.run(
      "INSERT INTO usage_sessions(id,zone_id,student_id,queue_entry_id,started_at,expected_end) VALUES(?,?,?,?,?,?)",
      id(),
      zoneId,
      user.student_id,
      qid,
      timestamp,
      new Date(
        Date.now() + s.setting("restroom_minutes") * 60000,
      ).toISOString(),
    );
    s.run(
      "INSERT INTO access_logs VALUES(?,?,?,?,?,?,?)",
      id(),
      timestamp,
      new Date().toLocaleString("sv-SE", { timeZone: "Europe/Saratov" }),
      zoneId,
      zone.floor_id,
      user.student_id,
      "application",
    );
    s.audit(user.id, "RESTROOM_START", "queue", qid, { zone_id: zoneId });
    return { id: qid };
  });
}
