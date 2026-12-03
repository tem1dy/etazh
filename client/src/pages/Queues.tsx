import { useContext, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  CookingPot,
  ShowerHead,
  DoorOpen,
  Users,
  Clock3,
  CalendarPlus,
  Settings2,
  Check,
  Play,
  Square,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { AppContext } from "../layouts/context";
import { api, type RecordData } from "../services/api";
import { useData } from "../hooks/useData";
import {
  Button,
  DataState,
  Empty,
  PageHead,
  Section,
  Status,
  datetime,
} from "../components/ui";
import { Expandable } from "../components/Motion";
import { RestroomFinder } from "../features/RestroomFinder";
const names: Record<string, string> = {
  kitchen: "Кухня",
  shower: "Душевая",
  restroom: "Туалет",
};
export default function Queues() {
  const { user, mutate, form } = useContext(AppContext),
    { zoneId } = useParams(),
    [params, setParams] = useSearchParams();
  const management = ["COMMANDANT", "FLOOR_REP"].includes(user.role);
  const zones = useData<RecordData[]>("/zones", true),
    floors = useData<RecordData[]>("/floors"),
    reservations = useData<RecordData[]>("/reservations", true),
    queue = useData(zoneId ? `/zones/${zoneId}/queue` : "/auth/me", !!zoneId);
  const floor = params.get("floor") || String(user.student?.floor_id || "all"),
    type = params.get("type") || "all";
  const [busy, setBusy] = useState("");
  const filtered =
    zones.data?.filter(
      (z) =>
        (zoneId
          ? z.id === zoneId
          : floor === "all" || String(z.floor_id) === floor) &&
        (zoneId || type === "all" || z.type === type),
    ) || [];
  const update = (key: string, value: string) =>
    setParams((p) => {
      p.set(key, value);
      return p;
    });
  async function act(path: string, body: unknown = {}) {
    setBusy(path);
    await mutate(path, body);
    setBusy("");
  }
  function reserve(z: RecordData) {
    form({
      title: "Запись по времени",
      description: `${z.name} · ${z.session_minutes} минут · время Саратов (UTC+4)`,
      fields: [
        { name: "starts_at", label: "Дата и время", type: "datetime-local" },
      ],
      submit: (v) =>
        api("/reservations", "POST", {
          zone_id: z.id,
          starts_at: new Date(v.starts_at + ":00+04:00").toISOString(),
        }),
    });
  }
  function observe(z: RecordData) {
    form({
      title: "Состояние зоны",
      description: z.name,
      fields: [
        {
          name: "state",
          label: "Состояние",
          options: [
            { value: "AVAILABLE", label: "Открыта" },
            { value: "UNKNOWN", label: "Неизвестно" },
            { value: "MAINTENANCE", label: "Обслуживание" },
          ],
        },
        {
          name: "occupants",
          label: "Занятых мест без онлайн-записи",
          type: "number",
          value: 0,
          min: 0,
          max: z.capacity,
        },
        {
          name: "student_id",
          label: "ID жителя, если известен",
          required: false,
        },
        { name: "reason", label: "Основание", type: "textarea" },
      ],
      submit: (v) =>
        api(`/zones/${z.id}/observe`, "POST", {
          ...v,
          student_id: v.student_id || undefined,
        }),
    });
  }
  const activeReservations =
    reservations.data?.filter((r) =>
      ["RESERVED", "ACTIVATED"].includes(r.status),
    ) || [];
  return (
    <>
      {zoneId && (
        <Link className="back-link" to="/queues">
          <ChevronLeft size={16} />
          Пространства
        </Link>
      )}
      <PageHead
        title={zoneId ? filtered[0]?.name || "Очередь" : "Пространства"}
      />
      {!zoneId && <RestroomFinder />}
      {!zoneId && (
        <div className="toolbar space-toolbar">
          <div className="segmented" aria-label="Тип зоны">
            {[
              ["all", "Все"],
              ["kitchen", "Кухни"],
              ["shower", "Душевые"],
              ["restroom", "Туалеты"],
            ].map(([value, label]) => (
              <button
                key={value}
                aria-pressed={type === value}
                className={type === value ? "selected" : ""}
                onClick={() => update("type", value)}
              >
                {type === value && (
                  <motion.span
                    className="tab-indicator"
                    layoutId="facility-tab"
                  />
                )}
                <span>{label}</span>
              </button>
            ))}
          </div>
          <label className="inline-field">
            <span className="sr-only">Этаж</span>
            <select
              aria-label="Этаж"
              value={floor}
              onChange={(e) => update("floor", e.target.value)}
            >
              <option value="all">Все этажи</option>
              {floors.data?.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.number} этаж{f.is_demo ? " · демо" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <DataState loading={zones.loading} error={zones.error}>
        <div className="space-list">
          <AnimatePresence initial={false}>
            {filtered.map((z) => {
              const entry = z.my_entry,
                Icon =
                  z.type === "kitchen"
                    ? CookingPot
                    : z.type === "shower"
                      ? ShowerHead
                      : DoorOpen;
              return (
                <motion.article
                  className="space-row zone-card"
                  key={z.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="space-row-main">
                    <span className={`facility-icon ${z.type}`}>
                      <Icon size={22} />
                    </span>
                    <div className="space-row-name">
                      <h2>{names[z.type]}</h2>
                      <span>{z.floor} этаж</span>
                    </div>
                    <Status value={z.state} />
                    <span className="space-queue">
                      <Users size={16} />
                      {z.waiting} в очереди
                    </span>
                    <span className="space-wait">
                      <Clock3 size={16} />
                      {z.estimate_minutes === null
                        ? "—"
                        : `≈ ${z.estimate_minutes} мин`}
                    </span>
                    <div className="zone-actions">
                      {!entry &&
                        user.student_id &&
                        (z.type === "restroom" ? (
                          <Button
                            disabled={
                              !!busy ||
                              z.state !== "AVAILABLE" ||
                              z.available_capacity === 0
                            }
                            onClick={() => act(`/restrooms/${z.id}/start`)}
                          >
                            Занять место
                          </Button>
                        ) : (
                          <>
                            <Button
                              disabled={!!busy || z.state === "MAINTENANCE"}
                              onClick={() =>
                                act("/queues/join", { zone_id: z.id })
                              }
                            >
                              Встать в очередь
                            </Button>
                            <button
                              className="icon-button"
                              disabled={z.state === "MAINTENANCE"}
                              aria-label={`Записаться по времени: ${z.name}`}
                              onClick={() => reserve(z)}
                            >
                              <CalendarPlus size={19} />
                            </button>
                          </>
                        ))}
                      <Link
                        to={`/queues/${z.id}`}
                        className="text-link"
                        aria-label={`Подробнее: ${z.name}`}
                      >
                        <span>Подробнее</span>
                        <ChevronRight size={16} />
                      </Link>
                    </div>
                  </div>
                  {entry && (
                    <motion.div layout className="my-queue">
                      <div>
                        <Status value={entry.state} />
                        {entry.state === "WAITING" && (
                          <small>Перед вами: {entry.people_ahead}</small>
                        )}
                        {["CALLED", "CONFIRMED"].includes(entry.state) && (
                          <small>Начните до {datetime(entry.expires_at)}</small>
                        )}
                      </div>
                      <div className="button-row">
                        {entry.state === "CALLED" && (
                          <Button
                            disabled={!!busy}
                            onClick={() => act(`/queues/${entry.id}/confirm`)}
                          >
                            <Check size={16} />Я готов
                          </Button>
                        )}
                        {entry.state === "CONFIRMED" && (
                          <Button
                            disabled={!!busy}
                            onClick={() => act(`/queues/${entry.id}/start`)}
                          >
                            <Play size={16} />
                            Начать сеанс
                          </Button>
                        )}
                        {entry.state === "IN_PROGRESS" ? (
                          <Button
                            disabled={!!busy}
                            onClick={() => act(`/queues/${entry.id}/finish`)}
                          >
                            <Square size={16} />
                            Освободить
                          </Button>
                        ) : (
                          <Button
                            disabled={!!busy}
                            variant="secondary"
                            onClick={() => act(`/queues/${entry.id}/cancel`)}
                          >
                            Выйти из очереди
                          </Button>
                        )}
                      </div>
                    </motion.div>
                  )}
                  {management && (
                    <div className="zone-management">
                      <Button variant="ghost" onClick={() => observe(z)}>
                        <Settings2 size={16} />
                        Уточнить занятость
                      </Button>
                      {z.type !== "restroom" && (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            form({
                              title: "Добавить жителя в очередь",
                              fields: [
                                { name: "student_id", label: "ID студента" },
                              ],
                              submit: (v) =>
                                api("/queues/join", "POST", {
                                  zone_id: z.id,
                                  student_id: v.student_id,
                                }),
                            })
                          }
                        >
                          Добавить жителя
                        </Button>
                      )}
                    </div>
                  )}
                  {zoneId && (
                    <Expandable title="Состояние и вместимость">
                      <div className="zone-detail-readings">
                        <span>
                          Занято мест{" "}
                          <strong>
                            {z.occupied_capacity ?? "—"} / {z.capacity}
                          </strong>
                        </span>
                        <span>
                          Последнее сообщение{" "}
                          <strong>
                            {z.observed_at
                              ? datetime(z.observed_at)
                              : "Нет данных"}
                          </strong>
                        </span>
                        {z.next_reservation && (
                          <span>
                            Следующая запись{" "}
                            <strong>{datetime(z.next_reservation)}</strong>
                          </span>
                        )}
                        <p>
                          Занятость сообщают жители и сотрудники. Ожидание
                          указано приблизительно.
                        </p>
                      </div>
                    </Expandable>
                  )}
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
        {!filtered.length && <Empty title="Зоны не найдены" />}
      </DataState>
      {zoneId && (
        <Section title="Очередь" className="mt">
          <DataState loading={queue.loading} error={queue.error}>
            {queue.data?.entries?.length ? (
              <div className="queue-list">
                <AnimatePresence initial={false}>
                  {queue.data.entries.map((e: RecordData) => (
                    <motion.div
                      key={e.id}
                      layout="position"
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className={`queue-person ${e.is_me ? "is-me" : ""}`}
                    >
                      <b>{e.position}</b>
                      <span>{e.is_me ? "Вы" : e.student_id || "Житель"}</span>
                      <Status value={e.state} />
                      {management && e.student_id !== user.student_id && (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            form({
                              title: "Завершить запись",
                              fields: [
                                {
                                  name: "reason",
                                  label: "Причина",
                                  type: "textarea",
                                },
                              ],
                              submit: (v) =>
                                api(
                                  `/queues/${e.id}/${e.state === "IN_PROGRESS" ? "finish" : "cancel"}`,
                                  "POST",
                                  v,
                                ),
                            })
                          }
                        >
                          Завершить
                        </Button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <Empty title="Очередь пока пуста" />
            )}
          </DataState>
        </Section>
      )}
      <div className="mt">
        <Expandable
          title={`Записи по времени${activeReservations.length ? ` · ${activeReservations.length}` : ""}`}
        >
          <DataState loading={reservations.loading} error={reservations.error}>
            {activeReservations.length ? (
              <div className="reservation-list">
                {activeReservations.map((r) => (
                  <div key={r.id}>
                    <CalendarPlus size={20} />
                    <span>
                      <strong>{r.zone_name}</strong>
                      <small>
                        {datetime(r.starts_at)} —{" "}
                        {new Date(r.ends_at).toLocaleTimeString("ru-RU", {
                          timeZone: "Europe/Saratov",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {management ? ` · ${r.student_id}` : ""}
                      </small>
                    </span>
                    <Status value={r.status} />
                    {r.status === "RESERVED" &&
                      (r.student_id === user.student_id || management) && (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            r.student_id === user.student_id
                              ? act(`/reservations/${r.id}/cancel`)
                              : form({
                                  title: "Отменить запись",
                                  fields: [
                                    {
                                      name: "reason",
                                      label: "Причина",
                                      type: "textarea",
                                    },
                                  ],
                                  submit: (v) =>
                                    api(
                                      `/reservations/${r.id}/cancel`,
                                      "POST",
                                      v,
                                    ),
                                })
                          }
                        >
                          Отменить
                        </Button>
                      )}
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="Будущих записей нет" />
            )}
          </DataState>
        </Expandable>
      </div>
    </>
  );
}
