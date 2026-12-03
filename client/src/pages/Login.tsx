import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, ShieldCheck, Eye, EyeOff, KeyRound } from "lucide-react";
import { AppContext } from "../layouts/context";
import { api } from "../services/api";
import { Brand } from "../layouts/Shell";
import { Button, ErrorState } from "../components/ui";
export default function Login() {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { reload } = useContext(AppContext);
  const navigate = useNavigate();
  return (
    <div className="login-page">
      <div className="login-story">
        <Brand />
        <div className="login-copy">
          <div className="login-building" aria-hidden="true">
            <Building2 size={64} strokeWidth={1} />
          </div>
          <h1>
            Общее пространство.
            <br />
            <span>Понятные правила.</span>
          </h1>
          <p>
            Кухня без лишнего ожидания.
            <br />
            Дежурства без путаницы.
            <br />
            Ваш вклад — на виду.
          </p>
        </div>
        <div className="login-university">
          <ShieldCheck size={24} />
          <span>
            Саратовский государственный технический
            <br />
            университет имени Гагарина Ю. А.
          </span>
        </div>
      </div>
      <div className="login-form-wrap">
        <form
          className="login-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              const u = await api("/auth/login", "POST", {
                username,
                password,
              });
              reload();
              navigate(
                u.role === "COMMANDANT"
                  ? "/commandant"
                  : u.role === "ADMIN"
                    ? "/admin"
                    : "/dashboard",
              );
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <span className="login-mobile-brand">
            <Brand />
          </span>
          <h2>С возвращением</h2>
          <p>Войдите в личный кабинет общежития.</p>
          <label className="field">
            <span>ID студента или логин</span>
            <input
              autoComplete="username"
              required
              placeholder="Например, S002"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Пароль</span>
            <span className="password-input">
              <input
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={show ? "Скрыть пароль" : "Показать пароль"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>
          {error && <ErrorState message={error} />}
          <Button className="full" disabled={busy} type="submit">
            {busy ? "Входим…" : "Войти в кабинет"}
          </Button>
          <div className="login-help">
            <KeyRound size={16} />
            <span>Нет доступа? Обратитесь к коменданту.</span>
          </div>
          <details className="demo-login">
            <summary>Демонстрационные аккаунты</summary>
            <p>
              Пароль для всех: <code>HiveDemo!2026</code>
            </p>
            <div className="demo-roles">
              {[
                ["S002", "Студент"],
                ["S001", "Староста"],
                ["commandant", "Комендант"],
                ["admin", "Администратор"],
              ].map(([login, label]) => (
                <button
                  type="button"
                  key={login}
                  onClick={() => {
                    setUsername(login);
                    setPassword("HiveDemo!2026");
                  }}
                >
                  {label}
                  <small>{login}</small>
                </button>
              ))}
            </div>
            <small>
              Только для демонстрации. Не используйте эти пароли в рабочей
              системе.
            </small>
          </details>
        </form>
        <span className="login-foot">HIVE DORM / СГТУ · 2026</span>
      </div>
    </div>
  );
}
