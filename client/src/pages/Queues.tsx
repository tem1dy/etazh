import { useContext, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  CookingPot,
  ShowerHead,
  Users,
  Clock3,
  CalendarPlus,
  Settings2,
  Info,
  Check,
  Play,
  Square,
  X,
  ChevronLeft,
} from "lucide-react";
import { motion } from "motion/react";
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

export default function Queues() {
  const { user, mutate, form } = useContext(AppContext);
  const { zoneId } = useParams(),
    location = useLocation();
  const management = ["COMMANDANT", "FLOOR_REP"].includes(user.role);
  const zones = useData<RecordData[]>("/zones", true),
    reservations = useData<RecordData[]>("/reservations", true);
  const [floor, setFloor] = useState(String(user.student?.floor_id || "all")),
    [type, setType] = useState("all"),
    [busy, setBusy] = useState("");
  const queue = useData(
    zoneId ? `/zones/${zoneId}/queue` : "/auth/me",
    !!zoneId,
  );
  const filtered =
    zones.data?.filter(
      (z) =>
        (zoneId
          ? z.id === zoneId
          : floor === "all" || String(z.floor_id) === floor) &&
        (type === "all" || z.type === type),
    ) || [];
  const act = async (path: string) => {
    setBusy(path);
    await mutate(path);
    setBusy("");
  };
  function reservation(z: RecordData) {
    form({
      title: "Запись по времени",
      description: `${z.name}. Сеанс ${z.session_minutes} минут. Время местное, Саратов (UTC+4).`,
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
      title: "Подтвердить состояние зоны",
      description:
        "Внесите фактическое наблюдение. Занятые места без онлайн-записи учитываются в очереди.",
      fields: [
        {
          name: "state",
          label: "Состояние",
          options: [
            { value: "AVAILABLE", label: "Открыта для использования" },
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
          label: "ID жителя (если известен)",
          required: false,
        },
        { name: "reason", label: "Основание наблюдения", type: "textarea" },
      ],
      submit: (v) =>
        api(`/zones/${z.id}/observe`, "POST", {
          ...v,
          student_id: v.student_id || undefined,
        }),
    });
  }
  return (
    <>
      {zoneId && (
        <Link className="back-link" to="/queues">
          <ChevronLeft size={16} />
          Ко всем зонам
        </Link>
      )}
      <PageHead
        title={zoneId ? filtered[0]?.name || "Очередь зоны" : "Кухни и душевые"}
        description="Выберите зону, займите очередь или запишитесь на удобное время."
      />
      <div className="notice">
        <Info size={19} />
        <p>
          Занятость вводится вручную. «Неизвестно» означает, что состояние ещё
          не подтверждено. Время ожидания — оценка.
        </p>
      </div>
      {!zoneId && (
        <div className="toolbar">
          <div className="segmented" aria-label="Тип зоны">
            {[
              ["all", "Все зоны"],
              ["kitchen", "Кухни"],
              ["shower", "Душевые"],
            ].map(([value, label]) => (
              <button
                key={value}
                className={type === value ? "selected" : ""}
                aria-pressed={type === value}
                onClick={() => setType(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="inline-field">
            Этаж
            <select value={floor} onChange={(e) => setFloor(e.target.value)}>
              <option value="all">Все этажи</option>
              {[1, 2, 3, 4]
                .filter(
                  (f) => user.role !== "FLOOR_REP" || f === user.assigned_floor,
                )
                .map((f) => (
                  <option key={f} value={f}>
                    {f} этаж
                  </option>
                ))}
            </select>
          </label>
        </div>
      )}
      <DataState loading={zones.loading} error={zones.error}>
        <div className={`zone-grid ${zoneId ? "zone-grid-detail" : ""}`}>
          {filtered.map((z) => (
            <section className="zone-card" key={z.id}>
              <div className="zone-card-head">
                <span className={`facility-icon ${z.type}`}>
                  {z.type === "kitchen" ? (
                    <CookingPot size={25} />
                  ) : (
                    <ShowerHead size={25} />
                  )}
                </span>
                <div>
                  <h2>{z.type === "kitchen" ? "Кухня" : "Душевая"}</h2>
                  <p>
                    {z.floor_id} этаж · {z.capacity}{" "}
                    {z.capacity === 1 ? "место" : "места"}
                  </p>
                </div>
                <Status value={z.state} />
              </div>
              <div className="zone-readings">
                <div>
                  <Users size={17} />
                  <span>В очереди</span>
                  <b>{z.waiting}</b>
                </div>
                <div>
                  <Clock3 size={17} />
                  <span>Ожидание, оценка</span>
                  <b>
                    {["UNKNOWN", "MAINTENANCE"].includes(z.state)
                      ? "—"
                      : `≈ ${z.estimate_minutes} мин`}
                  </b>
                </div>
                <div>
                  <span>Занято мест</span>
                  <b>
                    {z.state === "UNKNOWN"
                      ? "—"
                      : `${z.occupancy} / ${z.capacity}`}
                  </b>
                </div>
              </div>
              {z.next_reservation && (
                <p className="zone-next-reservation">
                  Следующая запись: {datetime(z.next_reservation)}
                </p>
              )}
              {z.my_entry ? (
                <motion.div layout="position" className="my-queue">
                  <Status value={z.my_entry.state} />
                  {z.my_entry.state === "WAITING" && (
                    <p>
                      Перед вами: <strong>{z.my_entry.people_ahead}</strong> ·
                      позиция <strong>{z.my_entry.position}</strong>
                    </p>
                  )}
                  {["CALLED", "CONFIRMED"].includes(z.my_entry.state) && (
                    <p>Начните до {datetime(z.my_entry.expires_at)}</p>
                  )}
                  <div className="button-row">
                    {z.my_entry.state === "CALLED" && (
                      <Button
                        disabled={!!busy}
                        onClick={() => act(`/queues/${z.my_entry.id}/confirm`)}
                      >
                        <Check size={16} />Я готов
                      </Button>
                    )}
                    {z.my_entry.state === "CONFIRMED" && (
                      <Button
                        disabled={!!busy}
                        onClick={() => act(`/queues/${z.my_entry.id}/start`)}
                      >
                        <Play size={16} />
                        Начать сеанс
                      </Button>
                    )}
                    {z.my_entry.state === "IN_PROGRESS" ? (
                      <Button
                        disabled={!!busy}
                        onClick={() => act(`/queues/${z.my_entry.id}/finish`)}
                      >
                        <Square size={16} />
                        Завершить сеанс
                      </Button>
                    ) : (
                      <Button
                        disabled={!!busy}
                        variant="secondary"
                        onClick={() => act(`/queues/${z.my_entry.id}/cancel`)}
                      >
                        Выйти из очереди
                      </Button>
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="zone-actions">
                  {user.student_id && (
                    <>
                      <Button
                        disabled={!!busy || z.state === "MAINTENANCE"}
                        onClick={async () => {
                          setBusy(z.id);
                          await mutate("/queues/join", { zone_id: z.id });
                          setBusy("");
                        }}
                      >
                        {busy === z.id ? "Записываем…" : "Встать в очередь"}
                      </Button>
                      <Button
                        variant="secondary"
                        aria-label={`Записаться по времени: ${z.name}`}
                        disabled={z.state === "MAINTENANCE"}
                        onClick={() => reservation(z)}
                      >
                        <CalendarPlus size={18} />
                        Запись
                      </Button>
                    </>
                  )}
                  {!zoneId && (
                    <Link to={`/queues/${z.id}`} className="text-link">
                      Подробнее
                    </Link>
                  )}
                </div>
              )}
              {management &&
                ["COMMANDANT", "FLOOR_REP"].includes(user.role) && (
                  <div className="zone-management">
                    <Button variant="ghost" onClick={() => observe(z)}>
                      <Settings2 size={16} />
                      Уточнить занятость
                    </Button>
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
                  </div>
                )}
              {z.state === "UNKNOWN" && (
                <p className="zone-note">
                  Очередь ожидает подтверждения состояния зоны старостой или
                  комендантом.
                </p>
              )}
            </section>
          ))}
        </div>
        {!filtered.length && (
          <Empty title="Зоны не найдены" body="Измените выбранные фильтры." />
        )}
      </DataState>
      {zoneId && (
        <Section title="Очередь" className="mt">
          <DataState loading={queue.loading} error={queue.error}>
            {queue.data?.entries?.length ? (
              <div className="queue-list">
                {queue.data.entries.map((entry: RecordData) => (
                  <motion.div
                    key={entry.id}
                    layout="position"
                    className={
                      entry.is_me ? "queue-person is-me" : "queue-person"
                    }
                  >
                    <b>{entry.position}</b>
                    <span>
                      {entry.is_me
                        ? "Вы"
                        : entry.student_id || "Житель общежития"}
                    </span>
                    <Status value={entry.state} />
                    {management && entry.student_id !== user.student_id && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          form({
                            title: "Исключение в очереди",
                            fields: [
                              {
                                name: "reason",
                                label: "Причина",
                                type: "textarea",
                              },
                            ],
                            submit: (v) =>
                              api(
                                `/queues/${entry.id}/${entry.state === "IN_PROGRESS" ? "finish" : "cancel"}`,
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
              </div>
            ) : (
              <Empty
                title="Очередь пока пуста"
                body="Запишитесь, чтобы занять место."
              />
            )}
          </DataState>
        </Section>
      )}
      <Section title="Записи по времени" className="mt">
        <DataState loading={reservations.loading} error={reservations.error}>
          {reservations.data?.filter((r) =>
            ["RESERVED", "ACTIVATED"].includes(r.status),
          ).length ? (
            <div className="reservation-list">
              {reservations.data
                .filter((r) => ["RESERVED", "ACTIVATED"].includes(r.status))
                .map((r) => (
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
                      r.student_id === user.student_id && (
                        <Button
                          variant="ghost"
                          onClick={() => act(`/reservations/${r.id}/cancel`)}
                        >
                          Отменить
                        </Button>
                      )}
                  </div>
                ))}
            </div>
          ) : (
            <Empty
              title="Будущих записей нет"
              body="Выберите зону и нажмите «Запись»."
            />
          )}
        </DataState>
      </Section>
    </>
  );
}
