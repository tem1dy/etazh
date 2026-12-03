import { useContext } from "react";
import { Link } from "react-router-dom";
import {
  CookingPot,
  ShowerHead,
  Clock3,
  Trophy,
  ClipboardCheck,
  Users,
  ShieldCheck,
  ChevronRight,
  CalendarDays,
  Info,
} from "lucide-react";
import { AppContext } from "../layouts/context";
import { useData } from "../hooks/useData";
import {
  PageHead,
  Section,
  Stat,
  Status,
  TextLink,
  DataState,
  Empty,
  date,
} from "../components/ui";
import { ActivityChart } from "../components/Charts";
import type { RecordData } from "../services/api";
import { FloorReportSection } from "./Management";
export default function Dashboard() {
  const { user } = useContext(AppContext);
  const operational = ["COMMANDANT", "ADMIN"].includes(user.role);
  const summary = useData("/analytics/overview");
  const facilities = useData<RecordData[]>("/zones", true);
  const chores = useData<RecordData[]>("/chores");
  const points = useData("/points/me");
  const ruleValue = (name: string) =>
    points.data?.rules.find((r: RecordData) => r.id === name)?.amount;
  const floor = user.student?.floor_id || 1;
  const ownZones = facilities.data?.filter((z) => z.floor_id === floor) || [];
  const pending =
    chores.data?.filter((c) => c.status === "PENDING_REVIEW") || [];
  const current =
    chores.data
      ?.filter(
        (c) =>
          c.source === "application" &&
          c.student_id === user.student_id &&
          !["COMPLETED", "CANCELLED"].includes(c.status),
      )
      .sort((a, b) => a.due_at.localeCompare(b.due_at)) || [];
  const o = summary.data?.overview;
  const base =
    user.role === "COMMANDANT"
      ? "/commandant"
      : user.role === "ADMIN"
        ? "/admin"
        : "";
  return (
    <>
      <PageHead
        title={
          operational
            ? user.role === "ADMIN"
              ? "Система под контролем"
              : "Общежитие сегодня"
            : `Хорошего дня, ${user.student_id}`
        }
        description={
          operational
            ? "Текущие задачи, общие пространства и жизнь общежития."
            : "Всё важное о жизни в общежитии — здесь."
        }
        action={
          <div className="date-chip">
            <CalendarDays size={17} />
            {new Date().toLocaleDateString("ru-RU", {
              timeZone: "Europe/Saratov",
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </div>
        }
      />
      <div className="overview-stats">
        {operational ? (
          <>
            <Stat
              label="Жителей"
              value={o?.students ?? "—"}
              detail="4 этажа · исходный набор"
              icon={<Users size={18} />}
            />
            <Stat
              label="Дежурств на проверке"
              value={pending.length}
              detail="Операционные записи"
              icon={<ClipboardCheck size={18} />}
            />
            <Stat
              label="Выполнено за ноябрь"
              value={o ? `${o.completion_rate}%` : "—"}
              detail={o ? `${o.completed} из ${o.duties} дежурств` : ""}
            />
            <Stat
              label="Просрочено за ноябрь"
              value={o?.overdue ?? "—"}
              detail="Исторические дежурства"
            />
          </>
        ) : (
          <>
            <Stat
              label="Мой баланс"
              value={
                <>
                  {user.rank?.points ?? 0}
                  <span className="stat-unit">PTS</span>
                </>
              }
              detail={<Link to="/profile">История начислений</Link>}
              icon={<Trophy size={18} />}
            />
            <Stat
              label="Позиция в рейтинге"
              value={
                <>
                  <span className="stat-prefix">№</span>
                  {user.rank?.position ?? "—"}
                </>
              }
              detail={o ? `Среди ${o.students} жителей` : ""}
            />
            <Stat
              label="Текущие дежурства"
              value={current.length}
              detail={
                current.length
                  ? `Ближайшее — ${date(current[0].due_at, true)}`
                  : "Все текущие задачи завершены"
              }
            />
            <Stat
              label="Мой этаж"
              value={
                <>
                  {floor}
                  <span className="stat-unit">этаж</span>
                </>
              }
              detail={`Комната ${user.student?.room || "—"}`}
            />
          </>
        )}
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-main">
          <Section
            title={operational ? "Общие пространства" : "На моём этаже"}
            aside={
              <TextLink
                to={
                  user.role === "COMMANDANT" ? "/commandant/queues" : "/queues"
                }
              >
                Все зоны
              </TextLink>
            }
          >
            <div className="facility-summary">
              <div className="section-note">
                <span className="live-dot" />
                Текущий статус · обновление каждые 5 сек.
              </div>
              <DataState loading={facilities.loading} error={facilities.error}>
                <div className="facility-pair">
                  {ownZones.map((z) => (
                    <Link
                      className="facility-preview"
                      to={`/queues/${z.id}`}
                      key={z.id}
                    >
                      <span className={`facility-icon ${z.type}`}>
                        {z.type === "kitchen" ? (
                          <CookingPot size={24} />
                        ) : (
                          <ShowerHead size={24} />
                        )}
                      </span>
                      <div className="facility-preview-info">
                        <h3>{z.type === "kitchen" ? "Кухня" : "Душевая"}</h3>
                        <span>
                          {floor} этаж · {z.capacity}{" "}
                          {z.capacity === 1 ? "место" : "места"}
                        </span>
                        <Status value={z.state} />
                      </div>
                      <ChevronRight size={18} />
                      <div className="facility-preview-bottom">
                        <span>
                          <Users size={15} />
                          {z.waiting} в очереди
                        </span>
                        <span>
                          {z.state === "UNKNOWN"
                            ? "Ожидает проверки"
                            : z.estimate_minutes
                              ? `≈ ${z.estimate_minutes} мин`
                              : "Без ожидания"}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </DataState>
              <div className="inline-note">
                <Info size={16} />
                <span>
                  Занятость подтверждается вручную. История посещений не
                  определяет, свободна ли зона сейчас.
                </span>
              </div>
            </div>
          </Section>
          <Section
            title={operational ? "Требуют внимания" : "Ближайшие дежурства"}
            aside={
              <TextLink
                to={
                  operational
                    ? user.role === "ADMIN"
                      ? "/admin/audit"
                      : "/commandant/reviews"
                    : "/chores"
                }
              >
                {operational ? "Открыть" : "Все дежурства"}
              </TextLink>
            }
          >
            <DataState loading={chores.loading} error={chores.error}>
              {(operational ? pending : current).length ? (
                <div className="duty-preview-list">
                  {(operational ? pending : current).slice(0, 3).map((c) => (
                    <Link
                      key={c.id}
                      to={operational ? "/commandant/reviews" : "/chores"}
                      className="duty-preview"
                    >
                      <div className="duty-date">
                        <b>
                          {new Date(c.due_at).toLocaleDateString("ru-RU", {
                            day: "numeric",
                            timeZone: "Europe/Saratov",
                          })}
                        </b>
                        <span>
                          {new Date(c.due_at).toLocaleDateString("ru-RU", {
                            month: "short",
                            timeZone: "Europe/Saratov",
                          })}
                        </span>
                      </div>
                      <div>
                        <h3>{c.type_name}</h3>
                        <p>
                          {c.floor_id} этаж ·{" "}
                          {operational
                            ? c.student_id
                            : c.id.startsWith("demo-")
                              ? "Демонстрационное задание"
                              : "Обязательное дежурство"}
                        </p>
                      </div>
                      <Status value={c.status} />
                      <ChevronRight size={17} />
                    </Link>
                  ))}
                </div>
              ) : (
                <Empty
                  title={
                    operational
                      ? "Нет работ на проверке"
                      : "Нет незавершённых дежурств"
                  }
                  body={
                    operational
                      ? "Новые отчёты появятся после отправки студентами."
                      : "Дополнительные задания доступны в разделе дежурств."
                  }
                />
              )}
            </DataState>
          </Section>
          <Section
            title="Когда здесь тише"
            aside={<span className="period-label">2–29 ноября 2026</span>}
          >
            <div className="chart-intro">
              <span>Зарегистрированные посещения по часам</span>
              <div className="chart-legend">
                <span>
                  <i className="gold" />
                  Кухня
                </span>
                <span>
                  <i className="green" />
                  Душевая
                </span>
              </div>
            </div>
            <DataState loading={summary.loading} error={summary.error}>
              {summary.data && (
                <>
                  <ActivityChart data={summary.data.hourly} />
                  <div className="recommendation">
                    <Clock3 size={18} />
                    <div>
                      <strong>
                        Меньше посещений:{" "}
                        {summary.data.recommendations
                          .map((r: RecordData) => r.label)
                          .join(", ") || "нет данных"}
                      </strong>
                      <p>
                        Рекомендация по истории. Текущее ожидание может
                        отличаться.
                      </p>
                    </div>
                  </div>
                </>
              )}
            </DataState>
          </Section>
          {user.role === "COMMANDANT" && <FloorReportSection />}
        </div>
        <div className="dashboard-side">
          {!operational ? (
            <section className="points-feature">
              <div className="points-feature-top">
                <Trophy size={23} />
                <span>Мой вклад в общежитие</span>
              </div>
              <strong>
                {user.rank?.points ?? 0}
                <small>PTS</small>
              </strong>
              <p>
                Ответственность сегодня —<br />
                выше приоритет завтра.
              </p>
              <div className="points-feature-divider" />
              <div className="points-rule">
                <span>Дежурство в срок</span>
                <b>
                  {ruleValue("ON_TIME_DUTY_COMPLETION") === undefined
                    ? "—"
                    : `+${ruleValue("ON_TIME_DUTY_COMPLETION")}`}
                </b>
              </div>
              <div className="points-rule">
                <span>Дополнительная помощь</span>
                <b>
                  {ruleValue("ADDITIONAL_DUTY_COMPLETION") === undefined
                    ? "—"
                    : `+${ruleValue("ADDITIONAL_DUTY_COMPLETION")}`}
                </b>
              </div>
              <Link to="/ranking">
                Мой рейтинг
                <ChevronRight size={17} />
              </Link>
            </section>
          ) : (
            <Section title="Итоги ноября">
              <div className="mini-report">
                <div>
                  <span>Зарегистрировано посещений</span>
                  <strong>{o?.visits ?? "—"}</strong>
                </div>
                <div>
                  <span>Кухни</span>
                  <b>{o?.kitchen ?? "—"}</b>
                </div>
                <div>
                  <span>Душевые</span>
                  <b>{o?.shower ?? "—"}</b>
                </div>
                <TextLink to={`${base}/analytics`}>Открыть аналитику</TextLink>
              </div>
            </Section>
          )}
          <Section title="Общежитие по этажам" className="floor-map">
            <div className="floor-stack">
              {[4, 3, 2, 1].map((f) => (
                <Link
                  key={f}
                  to={
                    user.role === "COMMANDANT"
                      ? "/commandant/queues"
                      : "/queues"
                  }
                  className={f === floor ? "my-floor" : ""}
                >
                  <b>
                    {f}
                    <small>этаж</small>
                  </b>
                  <span>
                    {facilities.data
                      ?.filter((z) => z.floor_id === f)
                      .map((z) => (
                        <span
                          className={`zone-window ${z.state.toLowerCase()}`}
                          key={z.id}
                          title={`${z.name}: ${z.state === "UNKNOWN" ? "неизвестно" : z.state === "AVAILABLE" ? "свободно" : "занято"}`}
                        >
                          {z.type === "kitchen" ? (
                            <CookingPot size={18} />
                          ) : (
                            <ShowerHead size={18} />
                          )}
                        </span>
                      ))}
                  </span>
                  {f === floor ? (
                    <span className="floor-you">Ваш</span>
                  ) : (
                    <ChevronRight size={14} />
                  )}
                </Link>
              ))}
            </div>
            <div className="floor-map-legend">
              <span>
                <i />
                Свободно
              </span>
              <span>
                <i className="unknown" />
                Неизвестно
              </span>
            </div>
          </Section>
          <div className="policy-note">
            <ShieldCheck size={22} />
            <h3>Одинаковые правила для всех</h3>
            <p>
              Очередь движется по времени записи. Баллы PTS влияют только на
              приоритет переселения.
            </p>
            <TextLink to="/relocation">О переселении</TextLink>
          </div>
        </div>
      </div>
    </>
  );
}
