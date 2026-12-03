import { useContext, useState } from "react";
import {
  Plus,
  ClipboardList,
  CheckCheck,
  Clock3,
  Gift,
  Filter,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Expandable } from "../components/Motion";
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
  date,
  datetime,
  labels,
} from "../components/ui";
export default function Chores({ reviews = false }: { reviews?: boolean }) {
  const { user, form, mutate } = useContext(AppContext);
  const command = user.role === "COMMANDANT",
    floorView =
      user.role === "FLOOR_REP" && location.pathname.startsWith("/floor");
  const reviewer = command || floorView;
  const [params] = useSearchParams();
  const duties = useData<RecordData[]>("/chores"),
    pointConfig = useData("/points/me"),
    types = useData<RecordData[]>("/chore-types"),
    residents = useData<RecordData[]>(command ? "/students" : "/ranking");
  const [source, setSource] = useState("active"),
    [status, setStatus] = useState(params.get("status") || "all"),
    [type, setType] = useState("all"),
    [limit, setLimit] = useState(15),
    [busy, setBusy] = useState("");
  const rows =
    duties.data?.filter(
      (c) =>
        (reviews
          ? c.status === "PENDING_REVIEW"
          : (source === "active"
              ? !["COMPLETED", "CANCELLED"].includes(c.status)
              : c.source === source) &&
            (status === "all" ||
              (status === "OVERDUE"
                ? !!c.overdue_at &&
                  !["COMPLETED", "CANCELLED"].includes(c.status)
                : c.status === status))) &&
        (type === "all" || c.type_id === type) &&
        (command || floorView || c.student_id === user.student_id),
    ) || [];
  const extras =
    duties.data?.filter(
      (c) =>
        !c.student_id &&
        c.classification === "ADDITIONAL" &&
        c.status === "ASSIGNED" &&
        c.floor_id === user.student?.floor_id,
    ) || [];
  const active =
    duties.data?.filter(
      (c) =>
        c.student_id === user.student_id &&
        c.source === "application" &&
        !["COMPLETED", "CANCELLED"].includes(c.status),
    ) || [];
  function create() {
    form({
      title: "Назначить дежурство",
      fields: [
        {
          name: "type_id",
          label: "Тип дежурства",
          options: types.data?.map((t) => ({ value: t.id, label: t.name })),
        },
        {
          name: "student_id",
          label: "Студент",
          options: [
            { value: "", label: "Доступно для самостоятельной записи" },
            ...(residents.data || []).map((s) => ({
              value: s.id,
              label: `${s.id} · ${s.floor_id} этаж`,
            })),
          ],
          required: false,
        },
        {
          name: "floor_id",
          label: "Этаж",
          type: "number",
          min: 1,
          max: 4,
          value: 1,
        },
        {
          name: "classification",
          label: "Классификация",
          options: [
            { value: "MANDATORY", label: "Обязательное" },
            { value: "ADDITIONAL", label: "Дополнительное" },
          ],
        },
        { name: "description", label: "Что нужно сделать", type: "textarea" },
        {
          name: "due_at",
          label: "Срок (Саратов, UTC+4)",
          type: "datetime-local",
        },
      ],
      submit: (v) =>
        api("/chores", "POST", {
          ...v,
          student_id: v.student_id || null,
          due_at: new Date(v.due_at + ":00+04:00").toISOString(),
        }),
    });
  }
  const action = async (id: string, name: string) => {
    setBusy(id);
    await mutate(`/chores/${id}/${name}`);
    setBusy("");
  };
  return (
    <>
      <PageHead
        title={
          reviews
            ? "Проверка работ"
            : command
              ? "Дежурства общежития"
              : floorView
                ? "Дежурства этажа"
                : "Мои дежурства"
        }
        description={
          reviews
            ? "PTS начисляются после подтверждения выполненной работы."
            : "План работ, сроки и подтверждённый вклад в общее пространство."
        }
        action={
          command && !reviews ? (
            <Button onClick={create}>
              <Plus size={18} />
              Назначить дежурство
            </Button>
          ) : undefined
        }
      />
      <Section
        title={reviews ? "Ожидают решения" : "Список дежурств"}
        aside={
          command && !reviews ? (
            <Button
              variant="ghost"
              onClick={() =>
                form({
                  title: "Новый тип дежурства",
                  fields: [{ name: "name", label: "Название" }],
                  submit: (v) => api("/chore-types", "POST", v),
                })
              }
            >
              <Plus size={16} />
              Тип работы
            </Button>
          ) : undefined
        }
      >
        <div className="toolbar in-panel">
          {!reviews && (
            <div className="segmented">
              {[
                ["active", "Текущие"],
                ["application", "Новые записи"],
                ["historical", "История ноября"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  className={source === v ? "selected" : ""}
                  onClick={() => {
                    setSource(v);
                    setLimit(15);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          <div className="filter-group">
            <label className="sr-only" htmlFor="duty-type">
              Тип дежурства
            </label>
            <select
              id="duty-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="all">Все типы работ</option>
              {types.data?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {!reviews && (
              <>
                <label className="sr-only" htmlFor="duty-status">
                  Статус
                </label>
                <select
                  id="duty-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="all">Все статусы</option>
                  {[
                    "ASSIGNED",
                    "IN_PROGRESS",
                    "PENDING_REVIEW",
                    "COMPLETED",
                    "OVERDUE",
                    "REJECTED",
                  ].map((v) => (
                    <option key={v} value={v}>
                      {labels[v]}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
        <DataState loading={duties.loading} error={duties.error}>
          {rows.length ? (
            <div className="chores-list">
              {rows.slice(0, limit).map((c) => (
                <article key={c.id} className="chore-row">
                  <div className="chore-row-top">
                    <span
                      className={`chore-symbol ${c.overdue_at ? "late" : ""}`}
                    >
                      <ClipboardList size={20} />
                    </span>
                    <div className="chore-title">
                      <h3>
                        {c.type_name}
                        {c.classification === "ADDITIONAL" && (
                          <span className="additional-label">
                            Дополнительное
                          </span>
                        )}
                      </h3>
                      <p>
                        {c.floor_id} этаж · до {datetime(c.due_at)}
                        {command || floorView
                          ? ` · ${c.student_id || "Не назначено"}`
                          : ""}
                      </p>
                    </div>
                    <Status value={c.status} />
                  </div>
                  <p className="chore-description">{c.description}</p>
                  {c.original_status && c.original_status !== c.status && (
                    <p className="subtle">
                      Статус в исходном наборе: {labels[c.original_status]}.
                      Текущий статус учитывает последующие действия.
                    </p>
                  )}
                  {c.overdue_at && (
                    <p className="late-label">
                      Просрочено · {date(c.overdue_at)}.
                    </p>
                  )}
                  {c.evidence && (
                    <div className="evidence">
                      <strong>Отчёт студента</strong>
                      <p>{c.evidence}</p>
                      <small>
                        Отправлен {datetime(c.submitted_at)} ·{" "}
                        {c.submitted_at <= c.due_at ? "в срок" : "после срока"}
                      </small>
                    </div>
                  )}
                  {c.rejection_reason && (
                    <p className="rejection-note">
                      Доработка: {c.rejection_reason}
                    </p>
                  )}
                  {c.source === "historical" &&
                    c.original_status === "COMPLETED" && (
                      <p className="subtle">
                        Завершено в исходном наборе. Точное время выполнения
                        отсутствует.
                      </p>
                    )}
                  <div className="chore-actions">
                    {reviewer &&
                    c.status === "PENDING_REVIEW" &&
                    c.student_id !== user.student_id ? (
                      <>
                        <Button
                          disabled={busy === c.id}
                          onClick={() => action(c.id, "approve")}
                        >
                          Принять работу
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            form({
                              title: "Отправить на доработку",
                              fields: [
                                {
                                  name: "reason",
                                  label: "Что нужно исправить",
                                  type: "textarea",
                                },
                              ],
                              submit: (v) =>
                                api(`/chores/${c.id}/reject`, "POST", v),
                            })
                          }
                        >
                          На доработку
                        </Button>
                      </>
                    ) : c.student_id === user.student_id &&
                      [
                        "ASSIGNED",
                        "IN_PROGRESS",
                        "REJECTED",
                        "OVERDUE",
                      ].includes(c.status) ? (
                      <>
                        {c.status !== "IN_PROGRESS" && (
                          <Button
                            variant="secondary"
                            disabled={busy === c.id}
                            onClick={() => action(c.id, "start")}
                          >
                            Начать работу
                          </Button>
                        )}
                        <Button
                          onClick={() =>
                            form({
                              title: "Отправить дежурство на проверку",
                              description: c.type_name,
                              fields: [
                                {
                                  name: "evidence",
                                  label: "Что выполнено",
                                  type: "textarea",
                                },
                              ],
                              submitLabel: "Отправить на проверку",
                              submit: (v) =>
                                api(`/chores/${c.id}/submit`, "POST", v),
                            })
                          }
                        >
                          Отправить отчёт
                        </Button>
                      </>
                    ) : null}
                    {command &&
                      c.source === "application" &&
                      !["COMPLETED", "CANCELLED"].includes(c.status) && (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            form({
                              title: "Отменить дежурство",
                              fields: [
                                {
                                  name: "reason",
                                  label: "Причина отмены",
                                  type: "textarea",
                                },
                              ],
                              submit: (v) =>
                                api(`/chores/${c.id}/cancel`, "POST", v),
                            })
                          }
                        >
                          Отменить задание
                        </Button>
                      )}
                    {c.status === "COMPLETED" && c.approved_at && (
                      <small>
                        {c.approver_name || "Сотрудник"} ·{" "}
                        {labels[c.approved_role] || "Проверяющий"} ·{" "}
                        {datetime(c.approved_at)}
                      </small>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title={reviews ? "Все работы проверены" : "Дежурства не найдены"}
              body={
                reviews
                  ? "Новые отчёты появятся здесь."
                  : "Измените фильтры или выберите историю ноября."
              }
            />
          )}
        </DataState>
        {rows.length > limit && (
          <div className="load-more">
            <Button variant="secondary" onClick={() => setLimit((n) => n + 20)}>
              Показать ещё · {rows.length - limit}
            </Button>
          </div>
        )}
      </Section>
      {reviewer && <ApprovalHistory />}
      {!reviewer && !reviews && (
        <Section
          title="Помочь общежитию"
          className="mt"
          aside={<Gift size={20} />}
        >
          <p className="panel-description">
            Дополнительные задания вашего этажа. Месячный лимит —{" "}
            {pointConfig.data?.extra_monthly_limit ?? "—"} PTS; одновременно
            заданий — {pointConfig.data?.extra_active_limit ?? "—"}. Баллы
            начисляются после проверки старостой или комендантом.
          </p>
          {extras.length ? (
            extras.map((c) => (
              <div className="extra-chore" key={c.id}>
                <div>
                  <h3>{c.type_name}</h3>
                  <p>
                    {c.description} · до {date(c.due_at)}
                  </p>
                </div>
                <span className="points-positive">
                  +
                  {pointConfig.data?.rules.find(
                    (r: RecordData) =>
                      r.id ===
                      (c.type_id === "community-help"
                        ? "APPROVED_COMMUNITY_HELP"
                        : "ADDITIONAL_DUTY_COMPLETION"),
                  )?.amount ?? "—"}{" "}
                  PTS
                </span>
                <Button
                  disabled={busy === c.id}
                  onClick={() => action(c.id, "claim")}
                >
                  Взять задание
                </Button>
              </div>
            ))
          ) : (
            <Empty
              title="Свободных заданий пока нет"
              body="Староста может предложить работу, а комендант — открыть набор."
            />
          )}
        </Section>
      )}
    </>
  );
}

export function ApprovalHistory() {
  const { user, form } = useContext(AppContext),
    reviews = useData<RecordData[]>("/duty-reviews");
  return (
    <Section title="История проверок" className="mt">
      <Expandable title="Показать решения">
        <DataState loading={reviews.loading} error={reviews.error}>
          {reviews.data?.length ? (
            <div className="review-history">
              {reviews.data.map((r) => (
                <div key={r.id}>
                  <span>
                    <strong>
                      {r.type_name} · {r.student_id}
                    </strong>
                    <small>
                      {r.reviewer_name} · {labels[r.reviewer_role]} ·{" "}
                      {datetime(r.created_at)}
                    </small>
                    {r.reason && <p>{r.reason}</p>}
                  </span>
                  <span>
                    {r.decision === "APPROVED"
                      ? "Принято"
                      : r.decision === "REJECTED"
                        ? "На доработку"
                        : "Отменено"}
                    {r.amount !== null && (
                      <small>
                        {r.amount > 0 ? "+" : ""}
                        {r.amount} PTS
                      </small>
                    )}
                  </span>
                  {user.role === "COMMANDANT" &&
                    r.decision === "APPROVED" &&
                    !!r.can_revoke && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          form({
                            title: "Исправить решение",
                            description:
                              "Начисление будет компенсировано. Работа вернётся на доработку.",
                            fields: [
                              {
                                name: "reason",
                                label: "Причина исправления",
                                type: "textarea",
                              },
                            ],
                            submit: (v) =>
                              api(`/duty-reviews/${r.id}/revoke`, "POST", v),
                          })
                        }
                      >
                        Исправить
                      </Button>
                    )}
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Решений пока нет" />
          )}
        </DataState>
      </Expandable>
    </Section>
  );
}
