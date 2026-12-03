import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import {
  Trophy,
  Building2,
  Bell,
  CheckCheck,
  ShieldCheck,
  GraduationCap,
  ClipboardList,
  Medal,
  Info,
  Plus,
  ChevronRight,
} from "lucide-react";
import { AppContext } from "../layouts/context";
import { api, type RecordData } from "../services/api";
import { useData } from "../hooks/useData";
import {
  Button,
  DataState,
  Empty,
  PageHead,
  Section,
  Stat,
  Status,
  Table,
  datetime,
  signed,
  ruleLabels,
  labels,
} from "../components/ui";
export function Ranking() {
  const { user } = useContext(AppContext);
  const ranking = useData<RecordData[]>("/ranking");
  const points = useData("/points/me");
  const [search, setSearch] = useState("");
  const me = ranking.data?.find((r) => r.is_me);
  return (
    <>
      <PageHead
        title="Рейтинг ответственности"
        description="Ваш вклад в общежитие определяет приоритет переселения."
      />
      <div className="ranking-summary">
        <div className="ranking-personal">
          <Trophy size={30} />
          <div>
            <span>Ваша позиция</span>
            <strong>
              {me ? `№ ${me.position}` : "—"}
              <small>из {ranking.data?.length || 0}</small>
            </strong>
          </div>
          <div className="ranking-balance">
            <b>{me?.points ?? 0}</b>
            <span>PTS</span>
          </div>
        </div>
        <div className="ranking-explainer">
          <h3>Как определяется место</h3>
          <p>
            PTS → меньше незакрытых просрочек → меньше нарушений → выше средний
            балл → ID студента.
          </p>
          <span>Одинаковые PTS могут давать разные позиции.</span>
        </div>
      </div>
      <div className="notice">
        <Info size={19} />
        <p>
          PTS не влияют на очередь в кухню и душевую. Высокое место в рейтинге
          не гарантирует переселение: нужны свободные места и решение
          администрации.
        </p>
      </div>
      <Section
        title="Жители общежития"
        aside={
          <label className="search-field">
            <span className="sr-only">Поиск по ID студента</span>
            <input
              placeholder="Найти по ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        }
      >
        <DataState loading={ranking.loading} error={ranking.error}>
          <div className="leaderboard">
            {ranking.data
              ?.filter((r) =>
                r.student_id.toLowerCase().includes(search.toLowerCase()),
              )
              .map((r) => (
                <div
                  key={r.student_id}
                  className={r.is_me ? "rank-row is-me" : "rank-row"}
                >
                  <span className={`rank-position top-${r.position}`}>
                    {r.position <= 3 ? <Medal size={22} /> : r.position}
                  </span>
                  <span className="rank-avatar">{r.student_id.slice(1)}</span>
                  <strong>
                    {r.student_id}
                    {r.is_me && <small>Это вы</small>}
                  </strong>
                  <b>
                    {r.points}
                    <small>PTS</small>
                  </b>
                </div>
              ))}
          </div>
        </DataState>
      </Section>
      <Section title="За что начисляются PTS" className="mt">
        <div className="rules-list">
          {points.data?.rules.map((r: RecordData) => (
            <div key={r.id}>
              <span>{ruleLabels[r.id]}</span>
              <b
                className={r.amount > 0 ? "points-positive" : "points-negative"}
              >
                {signed(r.amount)} PTS
              </b>
            </div>
          ))}
        </div>
        <p className="panel-description">
          Демонстрационные правила, не официальная политика университета.
          Исторически выполненные дежурства считаются своевременными: точных
          времён выполнения в источнике нет.
        </p>
      </Section>
    </>
  );
}
export function Relocation() {
  const { user, form } = useContext(AppContext);
  const places = useData<RecordData[]>("/relocation/places"),
    applications = useData<RecordData[]>("/relocation/applications");
  const manager = ["COMMANDANT", "ADMIN"].includes(user.role);
  const ranks = useData<RecordData[]>("/ranking");
  const transitions: Record<string, string[]> = {
    SUBMITTED: ["UNDER_REVIEW", "REJECTED", "WAITLISTED"],
    UNDER_REVIEW: ["APPROVED", "REJECTED", "WAITLISTED"],
    WAITLISTED: ["UNDER_REVIEW", "REJECTED"],
    APPROVED: ["COMPLETED", "REJECTED"],
  };
  return (
    <>
      <PageHead
        title="Переселение"
        description={
          manager
            ? "Заявки жителей и распределение доступных мест."
            : "Новые возможности — с прозрачным приоритетом."
        }
      />
      <div className="relocation-banner">
        <Building2 size={32} />
        <div>
          <h2>
            {manager
              ? "Решение за администрацией"
              : `Ваш приоритет: № ${user.rank?.position ?? "—"}`}
          </h2>
          <p>
            Рейтинг PTS учитывается при рассмотрении. Финальное решение зависит
            от наличия мест.
          </p>
        </div>
        <Link to="/ranking" className="button secondary">
          Смотреть рейтинг
        </Link>
      </div>
      <Section
        title="Доступные варианты"
        aside={<span className="period-label">Вакансии · демоданные</span>}
      >
        <DataState loading={places.loading} error={places.error}>
          <div className="places-grid">
            {places.data?.map((p) => (
              <article className="place" key={p.id}>
                <div className="place-heading">
                  <Building2 size={25} />
                  <span className="demo-label">Демо</span>
                </div>
                <h3>{p.title}</h3>
                <p>{p.dormitory_name}</p>
                <p className="subtle">{p.description}</p>
                <div className="place-bottom">
                  <span>
                    <b>{p.available}</b>{" "}
                    {p.available === 1 ? "место доступно" : "мест доступно"}
                  </span>
                  {user.student_id && (
                    <Button
                      disabled={
                        p.available <= 0 ||
                        applications.data?.some((a) =>
                          [
                            "SUBMITTED",
                            "UNDER_REVIEW",
                            "WAITLISTED",
                            "APPROVED",
                          ].includes(a.status),
                        )
                      }
                      onClick={() =>
                        form({
                          title: "Заявка на переселение",
                          description: p.title,
                          fields: [
                            {
                              name: "reason",
                              label: "Причина переселения",
                              type: "textarea",
                            },
                          ],
                          submitLabel: "Подать заявку",
                          submit: (v) =>
                            api("/relocation/applications", "POST", {
                              place_id: p.id,
                              reason: v.reason,
                            }),
                        })
                      }
                    >
                      Подать заявку
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </DataState>
      </Section>
      <Section
        title={manager ? "Заявки на переселение" : "Мои заявки"}
        className="mt"
      >
        <DataState loading={applications.loading} error={applications.error}>
          {applications.data?.length ? (
            <div className="application-list">
              {applications.data.map((a) => (
                <article key={a.id}>
                  <div className="application-heading">
                    <div>
                      <h3>{a.title}</h3>
                      <p>
                        {manager ? `${a.student_id} · ` : ""}
                        {datetime(a.created_at)} · приоритет № {a.priority}
                      </p>
                    </div>
                    <Status value={a.status} />
                  </div>
                  <p>{a.reason}</p>
                  {a.decision_reason && (
                    <div className="decision">
                      <strong>Решение администрации</strong>
                      <p>{a.decision_reason}</p>
                    </div>
                  )}
                  {manager && transitions[a.status] && (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        form({
                          title: "Рассмотреть заявку",
                          description: `${a.student_id} · приоритет № ${a.priority}`,
                          fields: [
                            {
                              name: "status",
                              label: "Решение",
                              options: transitions[a.status].map((status) => ({
                                value: status,
                                label: labels[status],
                              })),
                            },
                            {
                              name: "reason",
                              label: "Обоснование решения",
                              type: "textarea",
                            },
                          ],
                          submit: (v) =>
                            api(
                              `/relocation/applications/${a.id}/review`,
                              "POST",
                              v,
                            ),
                        })
                      }
                    >
                      Принять решение
                    </Button>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title={manager ? "Заявок пока нет" : "Вы ещё не подавали заявку"}
              body="Выберите подходящий вариант переселения."
            />
          )}
        </DataState>
      </Section>
    </>
  );
}
export function Notifications() {
  const { mutate } = useContext(AppContext);
  const notifications = useData<RecordData[]>("/notifications", true);
  return (
    <>
      <PageHead
        title="Уведомления"
        description="Вызовы из очереди, дежурства и решения администрации."
        action={
          <Button
            variant="secondary"
            disabled={!notifications.data?.some((n) => !n.read_at)}
            onClick={() => mutate("/notifications/read")}
          >
            <CheckCheck size={18} />
            Прочитать все
          </Button>
        }
      />
      <Section title="Последние события">
        <DataState loading={notifications.loading} error={notifications.error}>
          {notifications.data?.length ? (
            <div className="notifications-list">
              {notifications.data.map((n) => (
                <article key={n.id} className={n.read_at ? "read" : "unread"}>
                  <span className="notification-symbol">
                    <Bell size={20} />
                  </span>
                  <div>
                    <h3>
                      {n.title}
                      {!n.read_at && (
                        <span
                          className="unread-dot"
                          aria-label="Не прочитано"
                        />
                      )}
                    </h3>
                    <p>{n.body}</p>
                    <time>{datetime(n.created_at)}</time>
                  </div>
                  <Link
                    className="text-link"
                    to={n.href}
                    onClick={() => {
                      void mutate(`/notifications/${n.id}/read`);
                    }}
                  >
                    Открыть
                    <ChevronRight size={16} />
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title="Новых событий нет"
              body="Мы сообщим, когда подойдёт ваша очередь или изменится статус задания."
            />
          )}
        </DataState>
      </Section>
    </>
  );
}
export function Profile() {
  const { user } = useContext(AppContext);
  const history = useData<RecordData[]>("/points/history"),
    points = useData("/points/me");
  const [limit, setLimit] = useState(15);
  return (
    <>
      <PageHead
        title="Мой профиль"
        description="Личная информация и прозрачная история баллов."
      />
      <div className="profile-overview">
        <span className="profile-large-avatar">
          {user.student_id?.slice(1) || (user.role === "ADMIN" ? "A" : "К")}
        </span>
        <div>
          <h2>{user.student_id || labels[user.role]}</h2>
          <p>
            {labels[user.role]} ·{" "}
            {user.student
              ? `Этаж ${user.student.floor_id}, комната ${user.student.room}`
              : "СГТУ имени Гагарина Ю. А."}
          </p>
          <span className="subtle">
            Имена отсутствуют в исходном наборе — используется ID студента.
          </span>
        </div>
        {user.student && (
          <div className="profile-balance">
            <strong>
              {user.rank?.points ?? 0}
              <small>PTS</small>
            </strong>
            <Link to="/ranking">№ {user.rank?.position} в рейтинге</Link>
          </div>
        )}
      </div>
      {user.student && (
        <>
          <div className="overview-stats three">
            <Stat
              label="Средний балл"
              value={user.student.gpa.toFixed(2)}
              icon={<GraduationCap size={18} />}
            />
            <Stat
              label="Нарушений в исходных данных"
              value={user.student.source_violations}
              icon={<ShieldCheck size={18} />}
            />
            <Stat
              label="Дежурств выполнено (источник)"
              value={`${user.student.chores_completed_pct}%`}
              detail="Не используется для повторного начисления PTS"
              icon={<ClipboardList size={18} />}
            />
          </div>
          <Section
            title="История PTS"
            aside={
              <span className="period-label">Баланс = сумма всех операций</span>
            }
          >
            <DataState loading={history.loading} error={history.error}>
              <Table
                rows={history.data?.slice(0, limit) || []}
                columns={[
                  {
                    key: "reason",
                    label: "Основание",
                    render: (r) => (
                      <div>
                        <strong>{ruleLabels[r.reason] || r.reason}</strong>
                        <small>
                          {r.duty_id
                            ? `Дежурство ${r.duty_id}`
                            : r.violation_id
                              ? "Зарегистрированное нарушение"
                              : "Корректировка"}
                          {r.process === "system" ? " · система" : ""}
                        </small>
                      </div>
                    ),
                  },
                  {
                    key: "amount",
                    label: "Баллы",
                    render: (r) => (
                      <b
                        className={
                          r.amount > 0 ? "points-positive" : "points-negative"
                        }
                      >
                        {signed(r.amount)}
                      </b>
                    ),
                  },
                  {
                    key: "created_at",
                    label: "Дата начисления",
                    render: (r) => datetime(r.created_at),
                  },
                  {
                    key: "rule_version",
                    label: "Правило",
                    render: (r) =>
                      r.rule_version
                        ? `Версия ${r.rule_version}`
                        : "Компенсация",
                  },
                ]}
              />
              {(history.data?.length || 0) > limit && (
                <div className="load-more">
                  <Button
                    variant="secondary"
                    onClick={() => setLimit((n) => n + 20)}
                  >
                    Показать ещё
                  </Button>
                </div>
              )}
            </DataState>
            <div className="inline-note">
              <Info size={17} />
              <span>
                Историческим дежурствам не назначено вымышленное время
                выполнения. Дата в таблице — дата начисления баллов при импорте.
              </span>
            </div>
          </Section>
        </>
      )}
    </>
  );
}
