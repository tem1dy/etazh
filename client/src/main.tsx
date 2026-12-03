import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { AnimatePresence, MotionConfig } from "motion/react";
import "@fontsource-variable/golos-text";
import "./styles/app.css";
import "./styles/etazh.css";
import { api, type RecordData } from "./services/api";
import { AppContext, type FormSpec } from "./layouts/context";
import Shell from "./layouts/Shell";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Queues from "./pages/Queues";
import Chores from "./pages/Chores";
import Analytics from "./pages/Analytics";
import { Ranking, Relocation, Notifications, Profile } from "./pages/Personal";
import {
  Residents,
  Violations,
  FloorReports,
  AdminUsers,
  AdminSettings,
  Dormitories,
  Audit,
} from "./pages/Management";
import { Button, Empty, FormDialog, Loading, Toast } from "./components/ui";
function Application() {
  const [user, setUser] = useState<RecordData | null>(null),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0),
    [form, setForm] = useState<FormSpec | null>(null),
    [toast, setToast] = useState<{ message: string; error?: boolean } | null>(
      null,
    );
  const navigate = useNavigate();
  const pathname = useLocation().pathname;
  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "Общежитие без лишнего ожидания",
      login: "Вход",
      dashboard: "Сегодня",
      queues: "Пространства",
      chores: "Дежурства",
      ranking: "Рейтинг",
      relocation: "Переселение",
      profile: "Профиль",
      notifications: "Уведомления",
      reviews: "Проверка работ",
      analytics: "Аналитика",
      users: "Пользователи",
      settings: "Настройки",
      audit: "Журнал действий",
      students: "Жители",
      residents: "Жители этажа",
      floor: "Мой этаж",
      commandant: "Общежитие",
      admin: "Управление",
      dormitories: "Общежития",
      violations: "Нарушения",
    };
    document.title =
      "Этаж · " +
      (titles[pathname === "/" ? "/" : pathname.split("/").at(-1)!] ||
        "Пространство");
  }, [pathname]);
  const refresh = async () => {
    try {
      setUser(await api("/auth/session"));
    } catch {
      /* Keep the active workspace during a temporary network outage. */
    } finally {
      setLoading(false);
    }
  };
  const reload = () => {
    setRevision((n) => n + 1);
    void refresh();
  };
  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  const mutate = async (path: string, body: unknown = {}, method = "POST") => {
    try {
      await api(path, method, body);
      reload();
      setToast({ message: "Изменения сохранены" });
      return true;
    } catch (error) {
      setToast({ message: (error as Error).message, error: true });
      return false;
    }
  };
  const guard = (roles?: string[]) =>
    !user ? (
      <Navigate to="/login" replace />
    ) : roles && !roles.includes(user.role) ? (
      <div className="access-denied">
        <Empty
          title="Недостаточно прав"
          body="Для этой страницы нужна другая роль."
        >
          <Button onClick={() => navigate("/dashboard")}>
            Вернуться в кабинет
          </Button>
        </Empty>
      </div>
    ) : (
      <Outlet />
    );
  if (loading)
    return (
      <div className="boot">
        <Loading />
      </div>
    );
  return (
    <AppContext.Provider
      value={{
        user: user || {},
        revision,
        reload,
        logout: async () => {
          await api("/auth/logout", "POST", {});
          setUser(null);
          navigate("/login");
        },
        mutate,
        form: setForm,
        toast: (message, error) => setToast({ message, error }),
      }}
    >
      <MotionConfig reducedMotion="user">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route
            path="/login"
            element={
              user ? (
                <Navigate
                  to={
                    user.role === "COMMANDANT"
                      ? "/commandant"
                      : user.role === "ADMIN"
                        ? "/admin"
                        : user.role === "FLOOR_REP"
                          ? "/floor"
                          : "/dashboard"
                  }
                  replace
                />
              ) : (
                <Login />
              )
            }
          />
          <Route element={guard()}>
            <Route element={<Shell />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="queues" element={<Queues />} />
              <Route path="queues/:zoneId" element={<Queues />} />
              <Route path="chores" element={<Chores />} />
              <Route path="ranking" element={<Ranking />} />
              <Route path="relocation" element={<Relocation />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<Profile />} />
              <Route path="analytics" element={<Analytics />} />
              <Route element={guard(["FLOOR_REP"])}>
                <Route path="floor" element={<Dashboard />} />
                <Route path="floor/reviews" element={<Chores reviews />} />
                <Route path="floor/residents" element={<Residents />} />
                <Route path="floor/chores" element={<Chores />} />
                <Route path="floor/queues" element={<Queues />} />
                <Route path="floor/analytics" element={<Analytics />} />
              </Route>
              <Route element={guard(["COMMANDANT"])}>
                <Route path="commandant" element={<Dashboard />} />
                <Route path="commandant/students" element={<Residents />} />
                <Route path="commandant/chores" element={<Chores />} />
                <Route path="commandant/reviews" element={<Chores reviews />} />
                <Route path="commandant/violations" element={<Violations />} />
                <Route path="commandant/queues" element={<Queues />} />
                <Route path="commandant/analytics" element={<Analytics />} />
                <Route path="commandant/relocation" element={<Relocation />} />
              </Route>
              <Route element={guard(["ADMIN"])}>
                <Route path="admin" element={<Dashboard />} />
                <Route path="admin/users" element={<AdminUsers />} />
                <Route path="admin/dormitories" element={<Dormitories />} />
                <Route path="admin/settings" element={<AdminSettings />} />
                <Route path="admin/analytics" element={<Analytics />} />
                <Route path="admin/audit" element={<Audit />} />
              </Route>
              <Route
                path="*"
                element={
                  <Empty
                    title="Страница не найдена"
                    body="Выберите раздел в меню."
                  />
                }
              />
            </Route>
          </Route>
        </Routes>
        <AnimatePresence>
          {toast && <Toast key={toast.message} {...toast} />}
        </AnimatePresence>
        <AnimatePresence>
          {form && (
            <FormDialog key="form" spec={form} close={() => setForm(null)} />
          )}
        </AnimatePresence>
      </MotionConfig>
    </AppContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Application />
    </BrowserRouter>
  </React.StrictMode>,
);
