import type { Store, Row } from "../database/db.ts";
import { ranking } from "./operations.ts";

export type Filters = {
  from?: string;
  to?: string;
  floor?: number;
  zone_type?: string;
  zone?: string;
  duty_type?: string;
  duty_status?: string;
  source?: string;
  weekday?: number;
  aggregation?: "total" | "average";
};
export function analytics(s: Store, filters: Filters) {
  const source = filters.source || "historical";
  const weekday = (date: string) =>
    (new Date(date.slice(0, 10) + "T12:00:00+04:00").getUTCDay() + 6) % 7;
  const visits = s
    .all(
      "SELECT a.*,z.type zone_type,z.name zone_name FROM access_logs a JOIN zones z ON z.id=a.zone_id WHERE a.source=?",
      source,
    )
    .filter(
      (v) =>
        (!filters.from || v.local_datetime.slice(0, 10) >= filters.from) &&
        (!filters.to || v.local_datetime.slice(0, 10) <= filters.to) &&
        (!filters.floor || v.floor_id === filters.floor) &&
        (!filters.zone_type || v.zone_type === filters.zone_type) &&
        (!filters.zone || v.zone_id === filters.zone) &&
        (filters.weekday === undefined ||
          weekday(v.local_datetime) === filters.weekday),
    );
  const duties = s
    .all(
      "SELECT c.*,t.name type_name FROM chores c JOIN chore_types t ON t.id=c.type_id WHERE c.source=?",
      source,
    )
    .map((c): Row =>
      source === "historical"
        ? { ...c, status: c.original_status || c.status }
        : c,
    )
    .filter(
      (c) =>
        (!filters.from ||
          new Date(c.due_at).toLocaleDateString("sv-SE", {
            timeZone: "Europe/Saratov",
          }) >= filters.from) &&
        (!filters.to ||
          new Date(c.due_at).toLocaleDateString("sv-SE", {
            timeZone: "Europe/Saratov",
          }) <= filters.to) &&
        (!filters.floor || c.floor_id === filters.floor) &&
        (!filters.duty_type || c.type_id === filters.duty_type) &&
        (!filters.duty_status || c.status === filters.duty_status),
    );
  const group = (rows: Row[], key: (r: Row) => string) =>
    Object.entries(
      rows.reduce((acc: Record<string, number>, r: Row) => {
        const k = key(r);
        acc[k] = (acc[k] || 0) + 1;
        return acc;
      }, {}),
    ).map(([name, value]) => ({ name, value }));
  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: String(hour).padStart(2, "0") + ":00",
    kitchen: visits.filter(
      (v) =>
        +v.local_datetime.slice(11, 13) === hour && v.zone_type === "kitchen",
    ).length,
    restroom: visits.filter(
      (v) =>
        +v.local_datetime.slice(11, 13) === hour && v.zone_type === "restroom",
    ).length,
    shower: visits.filter(
      (v) =>
        +v.local_datetime.slice(11, 13) === hour && v.zone_type === "shower",
    ).length,
  }));
  const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

  const heatmap = weekdays.map((day, index) => ({
    day,
    cells: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      value: visits.filter(
        (v) =>
          weekday(v.local_datetime) === index &&
          +v.local_datetime.slice(11, 13) === hour,
      ).length,
    })),
  }));
  const daily = group(visits, (v) => v.local_datetime.slice(0, 10)).sort(
    (a, b) => a.name.localeCompare(b.name),
  );
  const byZone = group(visits, (v) => v.zone_id)
    .map((v) => ({
      ...v,
      label: s.get("SELECT name FROM zones WHERE id=?", v.name)!.name,
    }))
    .sort((a, b) => b.value - a.value);
  const students = s
    .all("SELECT id,floor_id FROM students")
    .filter((v) => !filters.floor || v.floor_id === filters.floor);
  const workloads = students.map((st) => ({
    student_id: st.id,
    floor: st.floor_id,
    assigned: duties.filter((c) => c.student_id === st.id).length,
    completed: duties.filter(
      (c) => c.student_id === st.id && c.status === "COMPLETED",
    ).length,
    overdue: duties.filter(
      (c) => c.student_id === st.id && c.status === "OVERDUE",
    ).length,
  }));
  const mean =
    workloads.reduce((sum, w) => sum + w.assigned, 0) / (workloads.length || 1);
  const deviation = Math.sqrt(
    workloads.reduce((sum, w) => sum + (w.assigned - mean) ** 2, 0) /
      (workloads.length || 1),
  );
  const floors = s
    .all("SELECT * FROM floors ORDER BY number,id")
    .filter((floor) => !filters.floor || floor.id === filters.floor)
    .map((floor) => {
      const f = floor.id;
      const residents = students.filter((st) => st.floor_id === f).length;
      const assigned = duties.filter((c) => c.floor_id === f).length;
      return {
        floor: f,
        name: `${floor.number} этаж`,
        kitchen: visits.filter(
          (v) => v.floor_id === f && v.zone_type === "kitchen",
        ).length,
        shower: visits.filter(
          (v) => v.floor_id === f && v.zone_type === "shower",
        ).length,
        restroom: visits.filter(
          (v) => v.floor_id === f && v.zone_type === "restroom",
        ).length,
        residents,
        assigned,
        per_student: residents ? +(assigned / residents).toFixed(2) : 0,
        completed: duties.filter(
          (c) => c.floor_id === f && c.status === "COMPLETED",
        ).length,
        overdue: duties.filter(
          (c) => c.floor_id === f && c.status === "OVERDUE",
        ).length,
        visits: visits.filter((v) => v.floor_id === f).length,
      };
    });
  const ranks = ranking(s).filter(
    (r) => !filters.floor || r.floor_id === filters.floor,
  );
  const distribution = [
    [-Infinity, 0, "Менее 0"],
    [0, 50, "0–49"],
    [50, 100, "50–99"],
    [100, 150, "100–149"],
    [150, 200, "150–199"],
    [200, Infinity, "200+"],
  ].map(([min, max, name]) => ({
    name,
    value: ranks.filter(
      (r) => r.points >= (min as number) && r.points < (max as number),
    ).length,
  }));
  const samples = s.get(
    "SELECT MIN(local_datetime) first,MAX(local_datetime) last FROM access_logs WHERE source=?",
    source,
  )!;
  const usage = s
    .all(
      "SELECT u.*,q.joined_at FROM usage_sessions u LEFT JOIN queue_entries q ON q.id=u.queue_entry_id WHERE u.finished_at IS NOT NULL",
    )
    .filter(
      (u) =>
        (!filters.floor ||
          s.get("SELECT floor_id FROM zones WHERE id=?", u.zone_id)!
            .floor_id === filters.floor) &&
        (!filters.zone || u.zone_id === filters.zone) &&
        (!filters.zone_type ||
          s.get("SELECT type FROM zones WHERE id=?", u.zone_id)?.type ===
            filters.zone_type) &&
        (filters.weekday === undefined ||
          weekday(
            new Date(u.started_at).toLocaleDateString("sv-SE", {
              timeZone: "Europe/Saratov",
            }),
          ) === filters.weekday) &&
        (!filters.from ||
          new Date(u.started_at).toLocaleDateString("sv-SE", {
            timeZone: "Europe/Saratov",
          }) >= filters.from) &&
        (!filters.to ||
          new Date(u.started_at).toLocaleDateString("sv-SE", {
            timeZone: "Europe/Saratov",
          }) <= filters.to),
    );
  const periodFrom = filters.from || samples.first?.slice(0, 10),
    periodTo = filters.to || samples.last?.slice(0, 10);
  let coveredDays = 0;
  if (periodFrom && periodTo) {
    for (
      let t = Date.parse(periodFrom + "T12:00:00Z");
      t <= Date.parse(periodTo + "T12:00:00Z");
      t += 86400000
    ) {
      const day = new Date(t).toISOString().slice(0, 10);
      if (filters.weekday === undefined || weekday(day) === filters.weekday)
        coveredDays++;
    }
  }
  const divisor =
    filters.aggregation === "average" ? Math.max(1, coveredDays) : 1;
  const attendance = hourly.map((h) => ({
    ...h,
    kitchen: +(h.kitchen / divisor).toFixed(2),
    shower: +(h.shower / divisor).toFixed(2),
    restroom: +(h.restroom / divisor).toFixed(2),
    total: +((h.kitchen + h.shower + h.restroom) / divisor).toFixed(2),
  }));
  const counts = hourly.map((h) => ({
    hour: h.hour,
    label: h.label,
    value: h.kitchen + h.shower + h.restroom,
  }));
  const peaks = counts
    .filter((h) => h.value > 0)
    .sort((a, b) => b.value - a.value || a.hour - b.hour)
    .slice(0, 2);
  return {
    source,
    attendance,
    aggregation: filters.aggregation || "total",
    covered_days: coveredDays,
    peak_hours: visits.length ? peaks : [],
    period: {
      from: filters.from || samples.first?.slice(0, 10) || null,
      to: filters.to || samples.last?.slice(0, 10) || null,
    },
    overview: {
      students: students.length,
      visits: visits.length,
      kitchen: visits.filter((v) => v.zone_type === "kitchen").length,
      shower: visits.filter((v) => v.zone_type === "shower").length,
      restroom: visits.filter((v) => v.zone_type === "restroom").length,
      duties: duties.length,
      completed: duties.filter((c) => c.status === "COMPLETED").length,
      overdue: duties.filter((c) => c.status === "OVERDUE").length,
      completion_rate: duties.length
        ? +(
            (duties.filter((c) => c.status === "COMPLETED").length /
              duties.length) *
            100
          ).toFixed(1)
        : 0,
    },
    hourly,
    heatmap,
    daily,
    by_zone: byZone,
    by_floor: floors,
    by_type: group(visits, (v) => v.zone_type),
    by_weekday: heatmap.map((day) => ({
      name: day.day,
      value: day.cells.reduce((sum, c) => sum + c.value, 0),
    })),
    recommendations: visits.length
      ? hourly
          .filter((h) => h.hour >= 6 && h.hour <= 22)
          .map((h) => ({
            hour: h.hour,
            label: h.label,
            value: h.kitchen + h.shower + h.restroom,
          }))
          .sort((a, b) => a.value - b.value || a.hour - b.hour)
          .slice(0, 3)
      : [],
    workloads,
    fairness: {
      mean: +mean.toFixed(2),
      standard_deviation: +deviation.toFixed(2),
      minimum: workloads.length
        ? Math.min(...workloads.map((w) => w.assigned))
        : 0,
      maximum: Math.max(...workloads.map((w) => w.assigned), 0),
      coefficient_of_variation: mean ? +(deviation / mean).toFixed(3) : 0,
      imbalance: mean > 0 && deviation / mean > 0.25,
      explanation:
        mean > 0 && deviation / mean > 0.25
          ? "Назначенная нагрузка заметно различается: разброс превышает 25% среднего. При новых назначениях учитывайте студентов с меньшим числом заданий."
          : "Разброс назначений не превышает порог 25% среднего. Сравнение учитывает число назначений, а не сложность работ.",
    },
    points_distribution: distribution,
    ranking: ranks.map((r) => ({
      student_id: r.student_id,
      position: r.position,
      points: r.points,
    })),
    operational: {
      completed_sessions: usage.length,
      average_usage_minutes: usage.length
        ? +(
            usage.reduce(
              (sum, u) =>
                sum +
                (Date.parse(u.finished_at) - Date.parse(u.started_at)) / 60000,
              0,
            ) / usage.length
          ).toFixed(1)
        : null,
      average_wait_minutes: usage.filter((u) => u.joined_at).length
        ? +(
            usage
              .filter((u) => u.joined_at)
              .reduce(
                (sum, u) =>
                  sum +
                  (Date.parse(u.started_at) - Date.parse(u.joined_at)) / 60000,
                0,
              ) / usage.filter((u) => u.joined_at).length
          ).toFixed(1)
        : null,
    },
  };
}
