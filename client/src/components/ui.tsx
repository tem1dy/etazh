import {
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Check,
  X,
  Inbox,
  LoaderCircle,
  ChevronRight,
} from "lucide-react";
import { motion } from "motion/react";
import { AppContext, type FormSpec } from "../layouts/context";
import type { RecordData } from "../services/api";

export const date = (value: string | null, short = false) =>
  value
    ? new Date(value).toLocaleDateString("ru-RU", {
        timeZone: "Europe/Saratov",
        day: "numeric",
        month: short ? "short" : "long",
      })
    : "Не указана";
export const datetime = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("ru-RU", {
        timeZone: "Europe/Saratov",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Не указано";
export const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;
export const labels: Record<string, string> = {
  ASSIGNED: "Назначено",
  IN_PROGRESS: "В работе",
  PENDING_REVIEW: "На проверке",
  COMPLETED: "Выполнено",
  OVERDUE: "Просрочено",
  REJECTED: "Отклонено",
  CANCELLED: "Отменено",
  WAITING: "В очереди",
  CALLED: "Моя очередь",
  CONFIRMED: "Готовность подтверждена",
  EXPIRED: "Истекло",
  AVAILABLE: "Свободно",
  OCCUPIED: "Занято",
  MAINTENANCE: "Обслуживание",
  UNKNOWN: "Неизвестно",
  SUBMITTED: "Подана",
  UNDER_REVIEW: "На рассмотрении",
  APPROVED: "Одобрена",
  WAITLISTED: "Лист ожидания",
  RESERVED: "Запись по времени",
  ACTIVATED: "Время записи",
  STUDENT: "Студент",
  FLOOR_REP: "Староста этажа",
  COMMANDANT: "Комендант",
  ADMIN: "Администратор",
  OPEN: "Открыто",
  RESOLVED: "Решено",
};
export const ruleLabels: Record<string, string> = {
  ON_TIME_DUTY_COMPLETION: "Дежурство в срок",
  ADDITIONAL_DUTY_COMPLETION: "Дополнительное дежурство",
  OVERDUE_DUTY: "Просроченное дежурство",
  LATE_DUTY_COMPLETION: "Дежурство после срока",
  CONFIRMED_VIOLATION: "Подтверждённое нарушение",
  APPROVED_COMMUNITY_HELP: "Помощь общежитию",
};
export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) {
  return (
    <motion.button
      className={`button ${variant} ${className}`}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.13 }}
      {...(props as any)}
    >
      {children}
    </motion.button>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className={`status ${value.toLowerCase()}`}>
      <span className="status-dot" />
      {labels[value] || value}
    </span>
  );
}
export function Empty({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Inbox size={28} />
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {children}
    </div>
  );
}
export function Loading() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="skeleton"
      aria-label="Загрузка"
      role="status"
    >
      <div />
      <div />
      <div />
    </motion.div>
  );
}
export function ErrorState({ message }: { message: string }) {
  return (
    <div className="error" role="alert">
      <AlertCircle size={18} />
      {message}
    </div>
  );
}
export function DataState({
  loading,
  error,
  children,
}: {
  loading: boolean;
  error: string;
  children: ReactNode;
}) {
  return loading ? (
    <Loading />
  ) : error ? (
    <ErrorState message={error} />
  ) : (
    <>{children}</>
  );
}
export function Section({
  title,
  aside,
  children,
  className = "",
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="section-head">
        <h2>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
export function PageHead({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
      </div>
      {action}
    </div>
  );
}
export function TextLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link className="text-link" to={to}>
      {children}
      <ChevronRight size={16} />
    </Link>
  );
}
export function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="stat">
      <div className="stat-label">
        {label}
        {icon}
      </div>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
export function Table({
  columns,
  rows,
  keyField = "id",
}: {
  columns: {
    key: string;
    label: string;
    render?: (row: RecordData) => ReactNode;
  }[];
  rows: RecordData[];
  keyField?: string;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const firstKey = rows[0]?.[keyField];
  useEffect(() => setPage(1), [rows.length, firstKey]);
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .slice((current - 1) * pageSize, current * pageSize)
            .map((row, i) => (
              <tr key={row[keyField] || i}>
                {columns.map((c) => (
                  <td key={c.key} data-label={c.label}>
                    {c.render ? c.render(row) : (row[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      {!rows.length && <Empty title="Записей пока нет" />}
      {pages > 1 && (
        <nav className="table-pagination" aria-label="Страницы таблицы">
          <Button
            variant="ghost"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            Назад
          </Button>
          <span aria-live="polite">
            {current} из {pages}
          </span>
          <Button
            variant="ghost"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            Далее
          </Button>
        </nav>
      )}
    </div>
  );
}
export function FormDialog({
  spec,
  close,
}: {
  spec: FormSpec;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { reload, toast } = useContext(AppContext);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <motion.dialog
      initial={{ opacity: 0, scale: 0.98, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, y: 4 }}
      transition={{ duration: 0.16 }}
      ref={ref}
      className="form-dialog"
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close();
      }}
    >
      <div className="dialog-head">
        <h2 id="dialog-title">{spec.title}</h2>
        <button
          className="icon-button"
          aria-label="Закрыть"
          disabled={busy}
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      {spec.description && (
        <p className="dialog-description">{spec.description}</p>
      )}
      <form
        aria-labelledby="dialog-title"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          const fd = new FormData(e.currentTarget);
          const values: RecordData = Object.fromEntries(fd.entries());
          for (const field of spec.fields)
            if (field.type === "number")
              values[field.name] = Number(values[field.name]);
          try {
            await spec.submit(values);
            reload();
            toast("Изменения сохранены");
            close();
          } catch (err) {
            setError((err as Error).message);
            setBusy(false);
          }
        }}
      >
        {spec.fields.map((field) => (
          <label className="field" key={field.name}>
            <span id={`field-label-${field.name}`}>{field.label}</span>
            {field.options ? (
              <select
                aria-labelledby={`field-label-${field.name}`}
                name={field.name}
                defaultValue={field.value}
                required={field.required !== false}
              >
                {field.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea
                aria-labelledby={`field-label-${field.name}`}
                name={field.name}
                defaultValue={field.value}
                required={field.required !== false}
                minLength={5}
                maxLength={2000}
                rows={3}
              />
            ) : (
              <input
                aria-labelledby={`field-label-${field.name}`}
                name={field.name}
                type={field.type || "text"}
                defaultValue={field.value}
                required={field.required !== false}
                min={field.min}
                max={field.max}
                maxLength={field.type === "number" ? undefined : 2000}
              />
            )}{" "}
            {field.help && <small>{field.help}</small>}
          </label>
        ))}
        {error && <ErrorState message={error} />}
        <div className="dialog-actions">
          <Button
            variant="secondary"
            type="button"
            disabled={busy}
            onClick={close}
          >
            Отмена
          </Button>
          <Button disabled={busy} type="submit">
            {busy ? (
              <>
                <LoaderCircle className="spin" size={17} /> Сохранение…
              </>
            ) : (
              spec.submitLabel || "Сохранить"
            )}
          </Button>
        </div>
      </form>
    </motion.dialog>
  );
}
export function Toast({
  message,
  error,
}: {
  message: string;
  error?: boolean;
}) {
  return (
    <motion.div
      className={`toast ${error ? "toast-error" : ""}`}
      role={error ? "alert" : "status"}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
    >
      {error ? <AlertCircle size={20} /> : <Check size={20} />}
      <span>{message}</span>
    </motion.div>
  );
}
