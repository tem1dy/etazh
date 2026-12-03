import { useContext, useState } from "react";
import {
  Users,
  Plus,
  Search,
  Flag,
  ClipboardList,
  AlertTriangle,
  Settings2,
  Building2,
  ShieldCheck,
  ScrollText,
  Check,
} from "lucide-react";
import { AppContext } from "../layouts/context";
import { useData } from "../hooks/useData";
import { api, type RecordData } from "../services/api";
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
  labels,
  ruleLabels,
  signed,
} from "../components/ui";

export function Residents() {
  const { user, form } = useContext(AppContext);
  const residents = useData<RecordData[]>("/students");
  const [search, setSearch] = useState(""),
    [floor, setFloor] = useState("all"),
    [selected, setSelected] = useState("");
  const ledger = useData<RecordData[]>(
    selected ? `/students/${selected}/points` : "/points/history",
  );
  return (
    <>
      <PageHead
        title={
          user.role === "FLOOR_REP" ? "Жители моего этажа" : "Жители общежития"
        }
        description="Учётные данные из исходного набора. Студенты представлены по ID."
      />
      <Section
        title="Список жителей"
        aside={
          <span className="period-label">
            {residents.data?.length || 0} жителей
          </span>
        }
      >
        <div className="toolbar in-panel">
          <label className="search-field">
            <Search size={17} />
            <input
              aria-label="Поиск по ID или комнате"
              placeholder="ID или комната…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {user.role !== "FLOOR_REP" && (
            <label className="inline-field">
              Этаж
              <select value={floor} onChange={(e) => setFloor(e.target.value)}>
                <option value="all">Все этажи</option>
                {[1, 2, 3, 4].map((f) => (
                  <option key={f} value={f}>
                    {f} этаж
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <DataState loading={residents.loading} error={residents.error}>
          <Table
            rows={
              residents.data?.filter(
                (s) =>
                  (floor === "all" || String(s.floor_id) === floor) &&
                  `${s.id} ${s.room}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              ) || []
            }
            columns={[
              {
                key: "id",
                label: "Студент",
                render: (r) => <strong>{r.id}</strong>,
              },
              { key: "floor_id", label: "Этаж" },
              { key: "room", label: "Комната" },
              { key: "gpa", label: "Средний балл" },
              { key: "points", label: "PTS", render: (r) => <b>{r.points}</b> },
              { key: "role", label: "Роль", render: (r) => labels[r.role] },
              {
                key: "action",
                label: "",
                render: (r) =>
                  user.role === "COMMANDANT" ? (
                    <Button variant="ghost" onClick={() => setSelected(r.id)}>
                      История PTS
                    </Button>
                  ) : null,
              },
            ]}
          />
        </DataState>
      </Section>
      {selected && user.role === "COMMANDANT" && (
        <Section
          title={`История PTS · ${selected}`}
          className="mt"
          aside={
            <Button variant="ghost" onClick={() => setSelected("")}>
              Закрыть
            </Button>
          }
        >
          <DataState loading={ledger.loading} error={ledger.error}>
            <Table
              rows={ledger.data || []}
              columns={[
                {
                  key: "reason",
                  label: "Основание",
                  render: (r) => (
                    <span>
                      {ruleLabels[r.reason] || r.reason}
                      <small>
                        {r.duty_id || r.violation_id || "Компенсация"}
                      </small>
                    </span>
                  ),
                },
                {
                  key: "amount",
                  label: "Баллы",
                  render: (r) => signed(r.amount),
                },
                {
                  key: "created_at",
                  label: "Начислено",
                  render: (r) => datetime(r.created_at),
                },
                {
                  key: "action",
                  label: "",
                  render: (r) =>
                    !r.correction_of ? (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          form({
                            title: "Компенсировать ошибочное начисление",
                            description: `Будет создана новая операция ${signed(-r.amount)} PTS. Исходная запись останется в истории.`,
                            fields: [
                              {
                                name: "reason",
                                label: "Причина исправления",
                                type: "textarea",
                              },
                            ],
                            submit: (v) =>
                              api(`/points/${r.id}/correct`, "POST", v),
                          })
                        }
                      >
                        Исправить
                      </Button>
                    ) : (
                      <span className="subtle">Компенсация</span>
                    ),
                },
              ]}
            />
          </DataState>
        </Section>
      )}
    </>
  );
}
export function Violations() {
  const { form } = useContext(AppContext);
  const violations = useData<RecordData[]>("/violations"),
    students = useData<RecordData[]>("/students");
  const [source, setSource] = useState("application");
  return (
    <>
      <PageHead
        title="Нарушения"
        description="Подтверждённые случаи с обоснованием и записью в истории PTS."
        action={
          <Button
            onClick={() =>
              form({
                title: "Зарегистрировать нарушение",
                description:
                  "После подтверждения будет применено действующее правило PTS.",
                fields: [
                  {
                    name: "student_id",
                    label: "Студент",
                    options: students.data?.map((s) => ({
                      value: s.id,
                      label: `${s.id} · ${s.floor_id} этаж`,
                    })),
                  },
                  {
                    name: "description",
                    label: "Подтверждённые обстоятельства",
                    type: "textarea",
                  },
                ],
                submit: (v) => api("/violations", "POST", v),
              })
            }
          >
            <Plus size={18} />
            Зарегистрировать
          </Button>
        }
      />
      <Section title="Реестр нарушений">
        <div className="toolbar in-panel">
          <div className="segmented">
            {[
              ["application", "Новые записи"],
              ["historical", "Исходный набор"],
            ].map(([v, l]) => (
              <button
                key={v}
                className={source === v ? "selected" : ""}
                onClick={() => setSource(v)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <DataState loading={violations.loading} error={violations.error}>
          <Table
            rows={violations.data?.filter((v) => v.source === source) || []}
            columns={[
              { key: "student_id", label: "Студент" },
              { key: "description", label: "Обстоятельства" },
              {
                key: "created_at",
                label: "Зарегистрировано",
                render: (r) =>
                  r.created_at
                    ? datetime(r.created_at)
                    : "Время в источнике отсутствует",
              },
              {
                key: "source",
                label: "Источник",
                render: (r) =>
                  r.source === "historical" ? "Исходный набор" : "Комендант",
              },
            ]}
          />
        </DataState>
      </Section>
    </>
  );
}
export function FloorReportSection() {
  const { user, form, mutate } = useContext(AppContext);
  const reports = useData<RecordData[]>("/floor/reports");
  return (
    <Section
      title="Сообщения и предложения"
      aside={
        user.role === "FLOOR_REP" ? (
          <Button
            variant="secondary"
            onClick={() =>
              form({
                title: "Сообщение коменданту",
                fields: [
                  {
                    name: "kind",
                    label: "Тип сообщения",
                    options: [
                      { value: "PROBLEM", label: "Сообщить о проблеме" },
                      {
                        value: "CHORE_PROPOSAL",
                        label: "Предложить дополнительное дежурство",
                      },
                    ],
                  },
                  { name: "description", label: "Описание", type: "textarea" },
                ],
                submitLabel: "Отправить",
                submit: (v) => api("/floor/reports", "POST", v),
              })
            }
          >
            <Plus size={17} />
            Создать
          </Button>
        ) : undefined
      }
    >
      <DataState loading={reports.loading} error={reports.error}>
        {reports.data?.length ? (
          <div className="report-list">
            {reports.data.map((r) => (
              <article key={r.id}>
                <div className="report-symbol">
                  {r.kind === "PROBLEM" ? (
                    <AlertTriangle size={21} />
                  ) : (
                    <ClipboardList size={21} />
                  )}
                </div>
                <div>
                  <h3>
                    {r.kind === "PROBLEM"
                      ? "Проблема на этаже"
                      : "Предложение дежурства"}
                  </h3>
                  <p>{r.description}</p>
                  <small>
                    {r.floor_id} этаж · {datetime(r.created_at)}
                  </small>
                </div>
                <Status value={r.status} />
                {user.role === "COMMANDANT" && r.status === "OPEN" && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      form({
                        title: "Закрыть обращение",
                        fields: [
                          {
                            name: "reason",
                            label: "Принятые меры",
                            type: "textarea",
                          },
                        ],
                        submit: (v) =>
                          api(`/floor/reports/${r.id}/resolve`, "POST", v),
                      })
                    }
                  >
                    Решено
                  </Button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <Empty title="Новых обращений нет" />
        )}
      </DataState>
    </Section>
  );
}
export function FloorReports() {
  const { user } = useContext(AppContext);
  const summary = useData("/analytics/overview");
  const a = summary.data?.overview;
  return (
    <>
      <PageHead
        title={`${user.assigned_floor} этаж · рабочее пространство`}
        description="Жители, общие зоны и предложения для коменданта."
      />
      <div className="overview-stats three">
        <Stat label="Жителей этажа" value={a?.students ?? "—"} />
        <Stat
          label="Дежурств выполнено за ноябрь"
          value={a?.completed ?? "—"}
        />
        <Stat label="Исторических просрочек" value={a?.overdue ?? "—"} />
      </div>
      <FloorReportSection />
      <div className="notice mt">
        <ShieldCheck size={19} />
        <p>
          Староста подтверждает занятость зон, помогает с очередями и предлагает
          работы. Староста проверяет чужие дежурства своего этажа.
        </p>
      </div>
    </>
  );
}
export function AdminUsers() {
  const { form } = useContext(AppContext);
  const users = useData<RecordData[]>("/admin/users");
  const [search, setSearch] = useState("");
  const edit = (u: RecordData) =>
    form({
      title: `Учётная запись · ${u.username}`,
      fields: [
        {
          name: "role",
          label: "Роль",
          value: u.role,
          options: ["STUDENT", "FLOOR_REP", "COMMANDANT", "ADMIN"].map((v) => ({
            value: v,
            label: labels[v],
          })),
        },
        {
          name: "assigned_floor",
          label: "Этаж старосты (только для старосты)",
          type: "number",
          value: u.assigned_floor || 1,
          min: 1,
          max: 4,
        },
        {
          name: "disabled",
          label: "Доступ",
          value: String(u.disabled),
          options: [
            { value: "0", label: "Разрешён" },
            { value: "1", label: "Заблокирован" },
          ],
        },
        {
          name: "password",
          label: "Новый пароль (не менее 12 символов)",
          type: "password",
          required: false,
        },
        { name: "reason", label: "Причина изменения", type: "textarea" },
      ],
      submit: (v) =>
        api(`/admin/users/${u.id}`, "PATCH", {
          ...v,
          disabled: v.disabled === "1",
          password: v.password || undefined,
        }),
    });
  return (
    <>
      <PageHead
        title="Пользователи"
        description="Роли, доступ и назначение старост этажей."
        action={
          <Button
            onClick={() =>
              form({
                title: "Создать учётную запись сотрудника",
                fields: [
                  { name: "username", label: "Логин" },
                  {
                    name: "role",
                    label: "Роль",
                    options: [
                      { value: "COMMANDANT", label: "Комендант" },
                      { value: "ADMIN", label: "Администратор" },
                    ],
                  },
                  {
                    name: "password",
                    label: "Пароль (не менее 12 символов)",
                    type: "password",
                  },
                  {
                    name: "reason",
                    label: "Основание создания",
                    type: "textarea",
                  },
                ],
                submit: (v) => api("/admin/users", "POST", v),
              })
            }
          >
            <Plus size={18} />
            Добавить сотрудника
          </Button>
        }
      />
      <Section
        title="Учётные записи"
        aside={
          <label className="search-field">
            <Search size={17} />
            <input
              aria-label="Найти учётную запись"
              placeholder="Поиск по логину…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        }
      >
        <DataState loading={users.loading} error={users.error}>
          <Table
            rows={
              users.data?.filter((u) =>
                u.username.toLowerCase().includes(search.toLowerCase()),
              ) || []
            }
            columns={[
              {
                key: "username",
                label: "Логин",
                render: (u) => <strong>{u.username}</strong>,
              },
              { key: "role", label: "Роль", render: (u) => labels[u.role] },
              { key: "assigned_floor", label: "Этаж старосты" },
              {
                key: "disabled",
                label: "Доступ",
                render: (u) => (u.disabled ? "Заблокирован" : "Разрешён"),
              },
              {
                key: "action",
                label: "",
                render: (u) => (
                  <Button variant="ghost" onClick={() => edit(u)}>
                    Изменить
                  </Button>
                ),
              },
            ]}
          />
        </DataState>
      </Section>
    </>
  );
}
export function AdminSettings() {
  const { form } = useContext(AppContext);
  const config = useData("/admin/settings");
  const settingNames: Record<string, string> = {
    shower_minutes: "Сеанс душевой, мин",
    restroom_minutes: "Ориентир использования туалета, мин",
    occupancy_report_minutes: "Актуальность сообщения о туалете, мин",
    kitchen_minutes: "Сеанс кухни, мин",
    confirmation_minutes: "Подтверждение готовности, мин",
    extra_points_monthly_limit: "Лимит дополнительных PTS в месяц",
    extra_active_limit: "Одновременно дополнительных заданий",
  };
  return (
    <>
      <PageHead
        title="Правила и настройки"
        description="Изменения правил применяются к будущим операциям. История сохраняет прежние значения."
      />
      <div className="notice">
        <InfoIcon />
        <p>
          Значения PTS используются для демонстрации и не являются официальной
          политикой университета.
        </p>
      </div>
      <DataState loading={config.loading} error={config.error}>
        {config.data && (
          <>
            <Section title="Начисление PTS">
              <div className="settings-list">
                {config.data.rules.map((r: RecordData) => (
                  <div key={r.id}>
                    <span>
                      <strong>{ruleLabels[r.id]}</strong>
                      <small>Версия {r.version}</small>
                    </span>
                    <b
                      className={
                        r.amount > 0 ? "points-positive" : "points-negative"
                      }
                    >
                      {signed(r.amount)} PTS
                    </b>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        form({
                          title: ruleLabels[r.id],
                          fields: [
                            {
                              name: "amount",
                              label: "Количество PTS",
                              type: "number",
                              value: r.amount,
                              min: -100,
                              max: 100,
                            },
                            {
                              name: "reason",
                              label: "Обоснование изменения",
                              type: "textarea",
                            },
                          ],
                          submit: (v) =>
                            api("/admin/settings", "PATCH", {
                              rules: [{ id: r.id, amount: v.amount }],
                              reason: v.reason,
                            }),
                        })
                      }
                    >
                      Изменить
                    </Button>
                  </div>
                ))}
              </div>
            </Section>
            <Section title="Очереди и ограничения" className="mt">
              <div className="settings-list">
                {config.data.settings.map((r: RecordData) => (
                  <div key={r.key}>
                    <span>{settingNames[r.key]}</span>
                    <b>{r.value}</b>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        form({
                          title: settingNames[r.key],
                          fields: [
                            {
                              name: "value",
                              label: "Значение",
                              type: "number",
                              value: Number(r.value),
                              min: 1,
                              max: 240,
                            },
                            {
                              name: "reason",
                              label: "Обоснование изменения",
                              type: "textarea",
                            },
                          ],
                          submit: (v) =>
                            api("/admin/settings", "PATCH", {
                              settings: [{ key: r.key, value: v.value }],
                              reason: v.reason,
                            }),
                        })
                      }
                    >
                      Изменить
                    </Button>
                  </div>
                ))}
              </div>
            </Section>
          </>
        )}
      </DataState>
    </>
  );
}
function InfoIcon() {
  return <ShieldCheck size={19} />;
}
export function Dormitories() {
  const { form } = useContext(AppContext);
  const data = useData("/admin/dormitories");
  return (
    <>
      <PageHead
        title="Общежития и зоны"
        description="Структура пространства, вместимость зон и места для переселения."
        action={
          <Button
            onClick={() =>
              form({
                title: "Добавить общежитие",
                fields: [
                  { name: "name", label: "Название" },
                  { name: "reason", label: "Основание", type: "textarea" },
                ],
                submit: (v) => api("/admin/dormitories", "POST", v),
              })
            }
          >
            <Plus size={18} />
            Общежитие
          </Button>
        }
      />
      <DataState loading={data.loading} error={data.error}>
        {data.data && (
          <>
            <Section title="Общежития">
              <Table
                rows={data.data.dormitories}
                columns={[
                  { key: "name", label: "Название" },
                  {
                    key: "is_demo",
                    label: "Источник",
                    render: (r) =>
                      r.is_demo ? "Демоданные" : "Исходный набор",
                  },
                  {
                    key: "action",
                    label: "",
                    render: (r) => (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          form({
                            title: "Название общежития",
                            fields: [
                              {
                                name: "name",
                                label: "Название",
                                value: r.name,
                              },
                              {
                                name: "reason",
                                label: "Причина изменения",
                                type: "textarea",
                              },
                            ],
                            submit: (v) =>
                              api(`/admin/dormitories/${r.id}`, "PATCH", v),
                          })
                        }
                      >
                        Изменить
                      </Button>
                    ),
                  },
                ]}
              />
            </Section>
            <Section
              title="Этажи"
              className="mt"
              aside={
                <Button
                  variant="secondary"
                  onClick={() =>
                    form({
                      title: "Добавить этаж",
                      fields: [
                        {
                          name: "dormitory_id",
                          label: "Общежитие",
                          options: data.data.dormitories.map(
                            (d: RecordData) => ({ value: d.id, label: d.name }),
                          ),
                        },
                        {
                          name: "number",
                          label: "Номер этажа",
                          type: "number",
                          min: 1,
                          max: 50,
                        },
                        {
                          name: "reason",
                          label: "Основание",
                          type: "textarea",
                        },
                      ],
                      submit: (v) => api("/admin/floors", "POST", v),
                    })
                  }
                >
                  Добавить этаж
                </Button>
              }
            >
              <Table
                rows={data.data.floors}
                columns={[
                  { key: "number", label: "Этаж" },
                  {
                    key: "dormitory_id",
                    label: "Общежитие",
                    render: (f) =>
                      data.data.dormitories.find(
                        (d: RecordData) => d.id === f.dormitory_id,
                      )?.name,
                  },
                ]}
              />
            </Section>
            <Section title="Пространства" className="mt">
              <Table
                rows={data.data.zones}
                columns={[
                  { key: "name", label: "Зона" },
                  { key: "floor_id", label: "Этаж" },
                  { key: "capacity", label: "Вместимость" },
                  {
                    key: "state",
                    label: "Статус",
                    render: (z) => <Status value={z.state} />,
                  },
                  {
                    key: "action",
                    label: "",
                    render: (z) => (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          form({
                            title: "Настроить зону",
                            description:
                              "Для изменения вместимости зона должна быть без активных записей и сеансов.",
                            fields: [
                              {
                                name: "name",
                                label: "Название",
                                value: z.name,
                              },
                              {
                                name: "capacity",
                                label: "Вместимость",
                                type: "number",
                                value: z.capacity,
                                min: 1,
                                max: 10,
                              },
                              {
                                name: "reason",
                                label: "Основание",
                                type: "textarea",
                              },
                            ],
                            submit: (v) =>
                              api(`/admin/zones/${z.id}`, "PATCH", v),
                          })
                        }
                      >
                        Настроить
                      </Button>
                    ),
                  },
                ]}
              />
            </Section>
            <Section title="Комнаты" className="mt">
              <details className="details-table">
                <summary>Показать комнаты</summary>
                <Table
                  rows={data.data.rooms}
                  columns={[
                    { key: "number", label: "Номер" },
                    { key: "floor_id", label: "Этаж" },
                    {
                      key: "action",
                      label: "",
                      render: (r) => (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            form({
                              title: "Изменить номер комнаты",
                              fields: [
                                {
                                  name: "number",
                                  label: "Номер",
                                  value: r.number,
                                },
                                {
                                  name: "reason",
                                  label: "Причина",
                                  type: "textarea",
                                },
                              ],
                              submit: (v) =>
                                api(`/admin/rooms/${r.id}`, "PATCH", v),
                            })
                          }
                        >
                          Изменить
                        </Button>
                      ),
                    },
                  ]}
                />
              </details>
            </Section>
            <Section
              title="Места для переселения · демоданные"
              className="mt"
              aside={
                <Button
                  variant="secondary"
                  onClick={() =>
                    form({
                      title: "Добавить вариант переселения",
                      fields: [
                        {
                          name: "dormitory_id",
                          label: "Общежитие",
                          options: data.data.dormitories.map(
                            (d: RecordData) => ({ value: d.id, label: d.name }),
                          ),
                        },
                        { name: "title", label: "Вариант размещения" },
                        {
                          name: "description",
                          label: "Описание",
                          type: "textarea",
                        },
                        {
                          name: "capacity",
                          label: "Количество мест",
                          type: "number",
                          min: 0,
                          max: 100,
                          value: 1,
                        },
                        {
                          name: "reason",
                          label: "Основание",
                          type: "textarea",
                        },
                      ],
                      submit: (v) => api("/admin/places", "POST", v),
                    })
                  }
                >
                  <Plus size={16} />
                  Добавить
                </Button>
              }
            >
              <Table
                rows={data.data.places}
                columns={[
                  { key: "title", label: "Вариант" },
                  { key: "capacity", label: "Всего мест" },
                  {
                    key: "action",
                    label: "",
                    render: (p) => (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          form({
                            title: p.title,
                            fields: [
                              {
                                name: "capacity",
                                label: "Общее число мест",
                                type: "number",
                                value: p.capacity,
                                min: 0,
                                max: 100,
                              },
                              {
                                name: "reason",
                                label: "Основание изменения",
                                type: "textarea",
                              },
                            ],
                            submit: (v) =>
                              api(`/admin/places/${p.id}`, "PATCH", v),
                          })
                        }
                      >
                        Изменить места
                      </Button>
                    ),
                  },
                ]}
              />
            </Section>
          </>
        )}
      </DataState>
    </>
  );
}
export function Audit() {
  const data = useData<RecordData[]>("/admin/audit");
  const [search, setSearch] = useState("");
  return (
    <>
      <PageHead
        title="Журнал действий"
        description="Последние 500 действий: кто, когда и на каком основании изменил запись."
      />
      <Section
        title="Аудит системы"
        aside={
          <label className="search-field">
            <Search size={17} />
            <input
              aria-label="Поиск в журнале"
              placeholder="Действие или пользователь…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        }
      >
        <DataState loading={data.loading} error={data.error}>
          <Table
            rows={
              data.data?.filter((r) =>
                `${r.action} ${r.username} ${r.entity_id}`
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              ) || []
            }
            columns={[
              {
                key: "created_at",
                label: "Когда",
                render: (r) => datetime(r.created_at),
              },
              { key: "username", label: "Кто" },
              {
                key: "action",
                label: "Действие",
                render: (r) => <code>{r.action}</code>,
              },
              {
                key: "entity_type",
                label: "Запись",
                render: (r) => (
                  <span>
                    {r.entity_type}
                    <small>{r.entity_id}</small>
                  </span>
                ),
              },
              {
                key: "details",
                label: "Основание",
                render: (r) => (
                  <details>
                    <summary>Подробности</summary>
                    <pre className="audit-details">
                      {JSON.stringify(JSON.parse(r.details), null, 2)}
                    </pre>
                  </details>
                ),
              },
            ]}
          />
        </DataState>
      </Section>
    </>
  );
}
