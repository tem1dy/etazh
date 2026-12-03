import { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  ClipboardCheck,
  CookingPot,
  ShowerHead,
  DoorOpen,
  Users,
  Settings2,
  Building2,
  ScrollText,
  Clock3,
  Trophy,
  Check,
} from "lucide-react";
import { AppContext } from "../layouts/context";
import { useData } from "../hooks/useData";
import {
  PageHead,
  Section,
  Status,
  TextLink,
  DataState,
  Empty,
  datetime,
  Button,
  labels,
} from "../components/ui";
import { AnimatedNumber } from "../components/Motion";
import { FloorReportSection } from "./Management";
import { RestroomFinder } from "../features/RestroomFinder";
import type { RecordData } from "../services/api";
export function Assistance() {
  const { mutate } = useContext(AppContext),
    requests = useData<RecordData[]>("/assistance", true);
  const open = requests.data?.filter((r) => r.state === "OPEN") || [];
  if (!open.length) return null;
  return (
    <Section title="Нужна помощь">
      <div className="action-list">
        {open.map((r) => (
          <div key={r.id}>
            <DoorOpen size={20} />
            <span>
              <strong>
                {r.student_id} · {r.floor_id} этаж
              </strong>
              <small>Найти доступный туалет</small>
            </span>
            <Button
              variant="secondary"
              onClick={() => mutate(`/assistance/${r.id}/resolve`)}
            >
              Обработано
            </Button>
          </div>
        ))}
      </div>
    </Section>
  );
}
export default function Dashboard() {
  const { user } = useContext(AppContext),
    location = useLocation();
  const staff =
    user.role === "COMMANDANT" ||
    (user.role === "FLOOR_REP" && location.pathname.startsWith("/floor"));
  const admin = user.role === "ADMIN";
  const chores = useData<RecordData[]>("/chores"),
    zones = useData<RecordData[]>("/zones", true);
  const residents = useData<RecordData[]>(staff ? "/students" : "/ranking");
  const pending =
    chores.data?.filter(
      (c) => c.status === "PENDING_REVIEW" && c.student_id !== user.student_id,
    ) || [];
  const overdue =
    chores.data?.filter(
      (c) =>
        c.overdue_at &&
        !["COMPLETED", "CANCELLED"].includes(c.status) &&
        (staff || c.student_id === user.student_id),
    ) || [];
  const upcoming =
    chores.data
      ?.filter(
        (c) =>
          c.student_id === user.student_id &&
          !c.overdue_at &&
          !["COMPLETED", "CANCELLED"].includes(c.status),
      )
      .sort((a, b) => a.due_at.localeCompare(b.due_at)) || [];
  const mine = zones.data?.filter((z) => z.my_entry) || [];
  const local =
    zones.data?.filter(
      (z) => z.floor_id === user.student?.floor_id && z.type !== "restroom",
    ) || [];
  const base = user.role === "COMMANDANT" ? "/commandant" : "/floor";
  return (
    <>
      <PageHead
        title={
          admin
            ? "Управление"
            : staff
              ? user.role === "FLOOR_REP"
                ? "Мой этаж"
                : "Общежитие"
              : "Сегодня"
        }
        action={
          !staff && !admin ? (
            <Link className="balance-link" to="/ranking">
              <Trophy size={18} />
              <AnimatedNumber value={user.rank?.points || 0} /> PTS{" "}
              <span>· {user.rank?.position || "—"} место</span>
            </Link>
          ) : undefined
        }
      />
      {admin ? (
        <>
          <div className="admin-actions">
            {[
              [
                "/admin/users",
                "Пользователи",
                "Роли, старосты и доступ",
                Users,
              ],
              [
                "/admin/dormitories",
                "Пространства",
                "Зоны, этажи и места",
                Building2,
              ],
              [
                "/admin/settings",
                "Настройки",
                "Правила PTS и ограничения",
                Settings2,
              ],
              [
                "/admin/audit",
                "Журнал действий",
                "Изменения и основания",
                ScrollText,
              ],
            ].map(([path, title, description, Icon]: any) => (
              <Link to={path} key={path}>
                <Icon size={25} />
                <h2>{title}</h2>
                <p>{description}</p>
                <ArrowUpRight size={19} />
              </Link>
            ))}
          </div>
          <Section
            title="Переселение"
            aside={<TextLink to="/relocation">Рассмотреть заявки</TextLink>}
          >
            <p className="panel-description">
              Решение учитывает рейтинг и доступные места.
            </p>
          </Section>
        </>
      ) : staff ? (
        <>
          <div className="attention-strip">
            <Link to={`${base}/reviews`}>
              <strong>{pending.length}</strong>
              <span>на проверке</span>
              <ArrowUpRight size={18} />
            </Link>
            <Link to={`${base}/chores?status=OVERDUE`}>
              <strong>{overdue.length}</strong>
              <span>незакрытых просрочек</span>
              <ArrowUpRight size={18} />
            </Link>
            <Link
              to={
                user.role === "COMMANDANT"
                  ? "/commandant/students"
                  : "/floor/residents"
              }
            >
              <strong>
                {new Set(residents.data?.map((r) => r.room_id)).size}
              </strong>
              <span>заселённых комнат</span>
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="workspace-columns">
            <div className="stack">
              <Section
                title="Ожидают проверки"
                aside={<TextLink to={`${base}/reviews`}>Все работы</TextLink>}
              >
                <DataState loading={chores.loading} error={chores.error}>
                  {pending.length ? (
                    <div className="compact-duty-list">
                      {pending.slice(0, 4).map((c) => (
                        <Link key={c.id} to={`${base}/reviews`}>
                          <ClipboardCheck size={20} />
                          <span>
                            <strong>{c.type_name}</strong>
                            <small>
                              {c.student_id} · {c.floor_id} этаж
                            </small>
                          </span>
                          <Status value={c.status} />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <Empty title="Все работы проверены" />
                  )}
                </DataState>
              </Section>
              <Assistance />
              <FloorReportSection />
            </div>
            <div className="stack">
              <Section
                title={
                  user.role === "COMMANDANT" ? "Зоны по этажам" : "Зоны этажа"
                }
                aside={<TextLink to={`${base}/queues`}>Управлять</TextLink>}
              >
                <div className="operation-zones">
                  {(user.role === "COMMANDANT"
                    ? Array.from(
                        new Set(zones.data?.map((z) => z.floor_id)),
                      ).map((fid) => {
                        const rows = zones.data!.filter(
                          (z) => z.floor_id === fid,
                        );
                        return {
                          id: String(fid),
                          floor: rows[0].floor,
                          floor_id: fid,
                          type: "floor",
                          state: rows.some((z) => z.state === "MAINTENANCE")
                            ? "MAINTENANCE"
                            : rows.every((z) => z.state === "UNKNOWN")
                              ? "UNKNOWN"
                              : rows.some((z) => z.state === "OCCUPIED")
                                ? "OCCUPIED"
                                : "AVAILABLE",
                        };
                      })
                    : zones.data
                  )?.map((z) => (
                    <Link
                      key={z.id}
                      to={
                        z.type === "floor"
                          ? `/commandant/queues?floor=${z.floor_id}`
                          : `/queues/${z.id}`
                      }
                    >
                      <span>
                        {z.type === "floor" ? (
                          <Building2 size={18} />
                        ) : z.type === "kitchen" ? (
                          <CookingPot size={17} />
                        ) : z.type === "shower" ? (
                          <ShowerHead size={17} />
                        ) : (
                          <DoorOpen size={17} />
                        )}
                        <span>
                          {z.type === "floor"
                            ? `${z.floor} этаж`
                            : z.type === "kitchen"
                              ? "Кухня"
                              : z.type === "shower"
                                ? "Душевая"
                                : "Туалет"}
                          {z.type !== "floor" && <small>{z.floor} этаж</small>}
                        </span>
                      </span>
                      <Status value={z.state} />
                    </Link>
                  ))}
                </div>
              </Section>
              {user.role === "COMMANDANT" && (
                <Link className="quiet-link" to="/commandant/relocation">
                  <Building2 size={20} />
                  <span>Переселение и свободные места</span>
                  <ArrowUpRight size={18} />
                </Link>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="student-overview">
            <div className="stack">
              <Section
                title={mine.length ? "Моя очередь" : "Кухня и душевая"}
                aside={<TextLink to="/queues">Все пространства</TextLink>}
              >
                <DataState loading={zones.loading} error={zones.error}>
                  <div className="dashboard-zone-list">
                    {(mine.length ? mine : local).map((z) => (
                      <Link key={z.id} to={`/queues/${z.id}`}>
                        <span className={`facility-icon ${z.type}`}>
                          {z.type === "kitchen" ? (
                            <CookingPot size={23} />
                          ) : z.type === "shower" ? (
                            <ShowerHead size={23} />
                          ) : (
                            <DoorOpen size={23} />
                          )}
                        </span>
                        <span className="dashboard-zone-name">
                          <strong>
                            {z.type === "kitchen"
                              ? "Кухня"
                              : z.type === "shower"
                                ? "Душевая"
                                : "Туалет"}
                          </strong>
                          <small>
                            {z.my_entry
                              ? z.my_entry.state === "WAITING"
                                ? `Перед вами ${z.my_entry.people_ahead}`
                                : `${z.floor} этаж`
                              : z.waiting
                                ? `${z.waiting} в очереди`
                                : `${z.floor} этаж`}
                          </small>
                        </span>
                        <Status value={z.my_entry?.state || z.state} />
                        <ArrowUpRight size={17} />
                      </Link>
                    ))}
                  </div>
                </DataState>
              </Section>
              <RestroomFinder compact />
              <Section
                className="upcoming-panel"
                title="Ближайшие дежурства"
                aside={<TextLink to="/chores">Все дежурства</TextLink>}
              >
                <DataState loading={chores.loading} error={chores.error}>
                  {upcoming.length ? (
                    <div className="compact-duty-list">
                      {upcoming.slice(0, 3).map((c) => (
                        <Link key={c.id} to="/chores">
                          <span className="duty-day">
                            <b>
                              {new Date(c.due_at).toLocaleDateString("ru-RU", {
                                day: "numeric",
                                timeZone: "Europe/Saratov",
                              })}
                            </b>
                            <small>
                              {new Date(c.due_at).toLocaleDateString("ru-RU", {
                                month: "short",
                                timeZone: "Europe/Saratov",
                              })}
                            </small>
                          </span>
                          <span>
                            <strong>{c.type_name}</strong>
                            <small>
                              {c.id.startsWith("demo-")
                                ? "Учебное задание"
                                : datetime(c.due_at)}
                            </small>
                          </span>
                          <Status value={c.status} />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <Empty title="Ближайших дежурств нет" />
                  )}
                </DataState>
              </Section>
            </div>
            <div className="stack">
              {overdue.length > 0 ? (
                <Section
                  className="overdue-panel"
                  title="Нужно завершить"
                  aside={
                    overdue.length ? (
                      <span className="count-label">{overdue.length}</span>
                    ) : undefined
                  }
                >
                  {overdue.length ? (
                    <div className="overdue-list">
                      {overdue.slice(0, 4).map((c) => (
                        <Link key={c.id} to="/chores?status=OVERDUE">
                          <Clock3 size={18} />
                          <span>
                            <strong>{c.type_name}</strong>
                            <small>
                              {c.source === "historical"
                                ? "Просрочка из исходного набора"
                                : `Срок: ${datetime(c.due_at)}`}
                            </small>
                          </span>
                          <ArrowUpRight size={16} />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <Empty title="Нет незакрытых просрочек" />
                  )}
                </Section>
              ) : (
                <div className="clear-state">
                  <Check size={18} />
                  Просрочек нет
                </div>
              )}
              <Link to="/relocation" className="relocation-shortcut">
                <Building2 size={24} />
                <h2>Переселение</h2>
                <p>Доступные варианты и статус вашей заявки.</p>
                <span>
                  Посмотреть варианты <ArrowUpRight size={16} />
                </span>
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}
