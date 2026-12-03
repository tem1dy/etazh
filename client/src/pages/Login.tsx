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
    <div className="etazh-login">
      <a href="/" className="login-home">
        <Brand />
      </a>
      <form
        className="login-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const u = await api("/auth/login", "POST", { username, password });
            reload();
            navigate(
              u.role === "COMMANDANT"
                ? "/commandant"
                : u.role === "ADMIN"
                  ? "/admin"
                  : u.role === "FLOOR_REP"
                    ? "/floor"
                    : "/dashboard",
            );
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1>Войти в Этаж</h1>
        <label className="field">
          <span>ID студента или логин</span>
          <input
            autoComplete="username"
            required
            placeholder="S002"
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
        <p className="access-help">Доступ выдаёт администрация общежития.</p>
      </form>
    </div>
  );
}
