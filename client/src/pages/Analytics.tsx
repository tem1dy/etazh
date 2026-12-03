import { useState, useContext } from "react";
import { ChartNoAxesCombined, Info, CalendarRange, Clock3 } from "lucide-react";
import { AppContext } from "../layouts/context";
import { useData } from "../hooks/useData";
import { ActivityChart, SimpleChart } from "../components/Charts";
import {
  DataState,
  PageHead,
  Section,
  Stat,
  Table,
  Empty,
  labels,
} from "../components/ui";
import type { RecordData } from "../services/api";
export default function Analytics() {
  const { user } = useContext(AppContext);
  const [filters, setFilters] = useState({
    from: "2026-11-02",
    to: "2026-11-29",
    floor: user.role === "FLOOR_REP" ? String(user.assigned_floor) : "",
    zone_type: "",
    zone: "",
    duty_type: "",
    duty_status: "",
    source: "historical",
  });
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v),
  ).toString();
  const report = useData("/analytics/overview?" + query),
    zones = useData<RecordData[]>("/zones"),
    types = useData<RecordData[]>("/chore-types");
  const a = report.data;
  const update = (key: string, value: string) =>
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "zone_type" || key === "floor" ? { zone: "" } : {}),
    }));
  const max = a
    ? Math.max(
        1,
        ...a.heatmap.flatMap((d: RecordData) =>
          d.cells.map((c: RecordData) => c.value),
        ),
      )
    : 1;
  return (
    <>
      <PageHead
        title={
          user.role === "FLOOR_REP"
            ? "Аналитика моего этажа"
            : "Жизнь общежития в цифрах"
        }
        description="Фактические записи, понятные закономерности и справедливая нагрузка."
      />
      <div className="analytics-filters">
        <label>
          Источник
          <select
            value={filters.source}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                source: e.target.value,
                from: e.target.value === "historical" ? "2026-11-02" : "",
                to: e.target.value === "historical" ? "2026-11-29" : "",
              }))
            }
          >
            <option value="historical">История ноября 2026</option>
            <option value="application">Новые записи приложения</option>
          </select>
        </label>
        <label>
          С даты
          <input
            type="date"
            value={filters.from}
            onChange={(e) => update("from", e.target.value)}
          />
        </label>
        <label>
          По дату
          <input
            type="date"
            value={filters.to}
            onChange={(e) => update("to", e.target.value)}
          />
        </label>
        <label>
          Этаж
          <select
            value={filters.floor}
            onChange={(e) => update("floor", e.target.value)}
            disabled={user.role === "FLOOR_REP"}
          >
            <option value="">Все этажи</option>
            {[1, 2, 3, 4].map((f) => (
              <option key={f} value={f}>
                {f} этаж
              </option>
            ))}
          </select>
        </label>
        <label>
          Тип зоны
          <select
            value={filters.zone_type}
            onChange={(e) => update("zone_type", e.target.value)}
          >
            <option value="">Все зоны</option>
            <option value="kitchen">Кухня</option>
            <option value="shower">Душевая</option>
          </select>
        </label>
        <label>
          Зона
          <select
            value={filters.zone}
            onChange={(e) => update("zone", e.target.value)}
          >
            <option value="">Все</option>
            {zones.data
              ?.filter(
                (z) =>
                  (!filters.floor || z.floor_id === +filters.floor) &&
                  (!filters.zone_type || z.type === filters.zone_type),
              )
              .map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Тип дежурства
          <select
            value={filters.duty_type}
            onChange={(e) => update("duty_type", e.target.value)}
          >
            <option value="">Все типы</option>
            {types.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Статус дежурства
          <select
            value={filters.duty_status}
            onChange={(e) => update("duty_status", e.target.value)}
          >
            <option value="">Все статусы</option>
            {[
              "COMPLETED",
              "OVERDUE",
              "ASSIGNED",
              "IN_PROGRESS",
              "PENDING_REVIEW",
              "REJECTED",
            ].map((t) => (
              <option key={t} value={t}>
                {labels[t]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <DataState loading={report.loading} error={report.error}>
        {a && (
          <>
            <div className="overview-stats">
              <Stat
                label="Зарегистрированных посещений"
                value={a.overview.visits}
                detail={`${a.overview.kitchen} кухня · ${a.overview.shower} душевая`}
              />
              <Stat
                label="Назначено дежурств"
                value={a.overview.duties}
                detail={`${a.overview.students} жителей в выборке`}
              />
              <Stat
                label="Выполнено дежурств"
                value={`${a.overview.completion_rate}%`}
                detail={`${a.overview.completed} подтверждённых работ`}
              />
              <Stat
                label="Просрочено дежурств"
                value={a.overview.overdue}
                detail="По текущему фильтру"
              />
            </div>
            <div className="notice">
              <Info size={18} />
              <p>
                {filters.source === "historical"
                  ? "Исторические посещения — регистрации входа. Они не показывают длительность, фактическую занятость или время ожидания."
                  : "Операционные показатели рассчитаны по сеансам, записанным приложением."}
              </p>
            </div>
            <div className="analytics-grid">
              <Section
                title="Активность в течение дня"
                aside={<span className="period-label">Посещения</span>}
              >
                <div className="chart-legend padded">
                  <span>
                    <i className="gold" />
                    Кухня
                  </span>
                  <span>
                    <i className="green" />
                    Душевая
                  </span>
                </div>
                <ActivityChart data={a.hourly} />
              </Section>
              <Section title="Динамика посещений">
                <SimpleChart data={a.daily} line />
              </Section>
              <Section title="Посещения по этажам">
                <SimpleChart
                  data={a.by_floor.map((f: RecordData) => ({
                    name: f.name,
                    value: f.visits,
                  }))}
                />
              </Section>
              <Section title="Дни недели">
                <SimpleChart data={a.by_weekday} />
              </Section>
            </div>
            <Section
              title="Ритм недели"
              className="mt"
              aside={
                <span className="period-label">
                  День × час · число посещений
                </span>
              }
            >
              <div className="heatmap-scroll">
                <div className="heatmap">
                  <div className="heatmap-hours">
                    <span />
                    {Array.from({ length: 24 }, (_, h) => (
                      <span key={h}>
                        {h % 3 === 0 ? String(h).padStart(2, "0") : ""}
                      </span>
                    ))}
                  </div>
                  {a.heatmap.map((day: RecordData) => (
                    <div className="heatmap-row" key={day.day}>
                      <span>{day.day}</span>
                      {day.cells.map((c: RecordData) => (
                        <div
                          key={c.hour}
                          role="img"
                          aria-label={`${day.day}, ${c.hour}:00 — ${c.value} посещений`}
                          title={`${day.day}, ${c.hour}:00 — ${c.value} посещений`}
                          style={{
                            backgroundColor: c.value
                              ? `rgba(73, 111, 84, ${0.18 + (c.value / max) * 0.82})`
                              : "#eef0ea",
                          }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
              <div className="heatmap-key">
                <span>Меньше</span>
                {[0.15, 0.35, 0.6, 0.8, 1].map((n) => (
                  <i
                    key={n}
                    style={{ backgroundColor: `rgba(73,111,84,${n})` }}
                  />
                ))}
                <span>Больше</span>
              </div>
            </Section>
            <div className="analytics-grid mt">
              <Section title="Самые посещаемые зоны">
                <Table
                  rows={a.by_zone}
                  keyField="name"
                  columns={[
                    { key: "label", label: "Зона" },
                    {
                      key: "value",
                      label: "Посещения",
                      render: (r) => (
                        <div className="bar-value">
                          <span
                            style={{
                              width: `${(r.value / Math.max(1, a.by_zone[0]?.value)) * 100}%`,
                            }}
                          />
                          <b>{r.value}</b>
                        </div>
                      ),
                    },
                  ]}
                />
              </Section>
              <Section title="Окна с меньшей активностью">
                <div className="recommendation-list">
                  {a.recommendations.length ? (
                    a.recommendations.map((r: RecordData) => (
                      <div key={r.hour}>
                        <Clock3 size={22} />
                        <strong>
                          {r.label}–{String(r.hour + 1).padStart(2, "0")}:00
                        </strong>
                        <span>
                          {r.value} посещений
                          <br />
                          <small>за выбранный период</small>
                        </span>
                      </div>
                    ))
                  ) : (
                    <Empty title="Недостаточно посещений" />
                  )}
                </div>
                <p className="panel-description">
                  Частота посещений помогает выбрать время. Это рекомендация по
                  истории, а не прогноз фактической очереди.
                </p>
              </Section>
              <Section title="Нагрузка и просрочки по этажам">
                <Table
                  rows={a.by_floor}
                  keyField="floor"
                  columns={[
                    { key: "name", label: "Этаж" },
                    { key: "assigned", label: "Назначено" },
                    { key: "per_student", label: "На жителя" },
                    { key: "overdue", label: "Просрочено" },
                  ]}
                />
              </Section>
              <Section title="Текущее распределение PTS">
                <SimpleChart data={a.points_distribution} name="Жителей" />
              </Section>
            </div>
            <Section title="Справедливость назначений" className="mt">
              <div
                className={`fairness-note ${a.fairness.imbalance ? "imbalance" : ""}`}
              >
                <ChartNoAxesCombined size={25} />
                <div>
                  <h3>В среднем {a.fairness.mean} дежурства на жителя</h3>
                  <p>{a.fairness.explanation}</p>
                  <small>
                    Минимум {a.fairness.minimum} · максимум {a.fairness.maximum}{" "}
                    · стандартное отклонение {a.fairness.standard_deviation}
                  </small>
                </div>
              </div>
              <details className="details-table">
                <summary>Распределение по студентам</summary>
                <Table
                  rows={a.workloads}
                  keyField="student_id"
                  columns={[
                    { key: "student_id", label: "Студент" },
                    { key: "floor", label: "Этаж" },
                    { key: "assigned", label: "Назначено" },
                    { key: "completed", label: "Выполнено" },
                    { key: "overdue", label: "Просрочено" },
                  ]}
                />
              </details>
            </Section>
            <Section title="Текущий приоритет переселения" className="mt">
              <Table
                rows={a.ranking.slice(0, 10)}
                keyField="student_id"
                columns={[
                  { key: "position", label: "Позиция" },
                  { key: "student_id", label: "Студент" },
                  { key: "points", label: "PTS" },
                ]}
              />
            </Section>
            {filters.source === "application" && (
              <Section title="Измеренные новые сеансы" className="mt">
                <div className="overview-stats three">
                  <Stat
                    label="Завершено сеансов"
                    value={a.operational.completed_sessions}
                  />
                  <Stat
                    label="Среднее использование"
                    value={
                      a.operational.average_usage_minutes === null
                        ? "Нет данных"
                        : `${a.operational.average_usage_minutes} мин`
                    }
                  />
                  <Stat
                    label="Среднее ожидание"
                    value={
                      a.operational.average_wait_minutes === null
                        ? "Нет данных"
                        : `${a.operational.average_wait_minutes} мин`
                    }
                  />
                </div>
              </Section>
            )}
          </>
        )}
      </DataState>
    </>
  );
}
