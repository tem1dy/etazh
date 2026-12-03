import { useContext, useEffect, useRef, useState } from "react";
import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  CookingPot,
  ClipboardList,
  Trophy,
  Building2,
  Bell,
  Users,
  ShieldCheck,
  ChartNoAxesCombined,
  Settings2,
  ScrollText,
  LogOut,
  Menu,
  X,
  ChevronDown,
  CircleHelp,
  UserRound,
  ClipboardCheck,
  Flag,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AppContext } from "./context";
import { labels } from "../components/ui";

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <i />
        <i />
        <i />
      </span>
      <span>
        HIVE<span className="brand-light"> DORM</span>
      </span>
    </span>
  );
}
type Item = [string, string, LucideIcon];
export default function Shell() {
  const { user, logout } = useContext(AppContext),
    [open, setOpen] = useState(false);
  const location = useLocation();
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width:800px)").matches,
  );
  const menuButton = useRef<HTMLButtonElement>(null),
    sidebar = useRef<HTMLElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width:800px)");
    const listener = () => setIsMobile(media.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);
  useEffect(() => {
    if (!open || !isMobile) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sidebar.current?.querySelector<HTMLElement>("a,button")?.focus();
    return () => {
      document.body.style.overflow = previous;
      menuButton.current?.focus();
    };
  }, [open, isMobile]);
  const student: Item[] = [
    ["/dashboard", "Обзор", LayoutDashboard],
    ["/queues", "Кухни и душевые", CookingPot],
    ["/chores", "Мои дежурства", ClipboardList],
    ["/ranking", "Рейтинг PTS", Trophy],
    ["/relocation", "Переселение", Building2],
    ["/notifications", "Уведомления", Bell],
  ];
  const rep: Item[] = [
    ["/floor", "Мой этаж", Building2],
    ["/floor/residents", "Жители этажа", Users],
    ["/floor/chores", "Дежурства этажа", ClipboardList],
    ["/floor/queues", "Управление зонами", CookingPot],
    ["/floor/analytics", "Аналитика этажа", ChartNoAxesCombined],
  ];
  const command: Item[] = [
    ["/commandant", "Обзор общежития", LayoutDashboard],
    ["/commandant/students", "Жители", Users],
    ["/commandant/chores", "Дежурства", ClipboardList],
    ["/commandant/reviews", "Проверка работ", ClipboardCheck],
    ["/commandant/violations", "Нарушения", Flag],
    ["/commandant/queues", "Кухни и душевые", CookingPot],
    ["/commandant/analytics", "Аналитика", ChartNoAxesCombined],
    ["/commandant/relocation", "Переселение", Building2],
  ];
  const admin: Item[] = [
    ["/admin", "Обзор системы", LayoutDashboard],
    ["/admin/users", "Пользователи", Users],
    ["/admin/dormitories", "Общежития и зоны", Building2],
    ["/admin/settings", "Правила и настройки", Settings2],
    ["/admin/analytics", "Аналитика", ChartNoAxesCombined],
    ["/admin/audit", "Журнал действий", ScrollText],
    ["/relocation", "Заявки на переселение", ClipboardCheck],
  ];
  const main =
    user.role === "COMMANDANT"
      ? command
      : user.role === "ADMIN"
        ? admin
        : student;
  const renderNav = (items: Item[]) =>
    items.map(([path, label, Icon]) => (
      <NavLink
        key={path}
        to={path}
        end
        onClick={() => setOpen(false)}
        className={({ isActive }) =>
          "nav-item" +
          (isActive ||
          (path === "/queues" && location.pathname.startsWith("/queues/"))
            ? " active"
            : "")
        }
      >
        <Icon size={19} />
        <span>{label}</span>
        {path === "/notifications" && user.unread > 0 && (
          <b className="nav-count">{user.unread}</b>
        )}
      </NavLink>
    ));
  return (
    <div className="app-shell">
      <a className="skip-link" href="#content">
        Перейти к содержимому
      </a>
      {open && (
        <button
          className="drawer-backdrop"
          onClick={() => setOpen(false)}
          aria-label="Закрыть навигацию"
        />
      )}
      <aside
        ref={sidebar}
        inert={isMobile && !open}
        role={isMobile && open ? "dialog" : undefined}
        aria-modal={isMobile && open ? true : undefined}
        onKeyDown={(e) => {
          if (!isMobile || !open) return;
          if (e.key === "Escape") {
            setOpen(false);
            return;
          }
          if (e.key === "Tab") {
            const items = Array.from(
              sidebar.current?.querySelectorAll<HTMLElement>("a,button") || [],
            );
            const first = items[0],
              last = items.at(-1);
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
        id="main-sidebar"
        className={`sidebar ${open ? "open" : ""}`}
        aria-label="Главная навигация"
      >
        <div className="sidebar-brand">
          <Link to={main[0][0]}>
            <Brand />
          </Link>
          <button
            className="icon-button mobile-only"
            aria-label="Закрыть меню"
            onClick={() => setOpen(false)}
          >
            <X />
          </button>
        </div>
        <div className="dorm-switch">
          <Building2 size={19} />
          <div>
            <strong>Общежитие СГТУ</strong>
            <small>Саратов · 4 этажа</small>
          </div>
        </div>
        <div className="nav-label">
          {user.role === "STUDENT" || user.role === "FLOOR_REP"
            ? "Личный кабинет"
            : "Управление"}
        </div>
        <nav>
          {renderNav(main)}
          {user.role === "FLOOR_REP" && (
            <>
              <div className="nav-label">
                Староста · {user.assigned_floor} этаж
              </div>
              {renderNav(rep)}
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="university">
            <ShieldCheck size={21} />
            <span>
              СГТУ имени
              <br />
              Гагарина Ю. А.
            </span>
          </div>
          <Link
            to="/profile"
            className="profile-link"
            onClick={() => setOpen(false)}
          >
            <span className="avatar">
              {user.student_id
                ? user.student_id.slice(1)
                : user.role === "ADMIN"
                  ? "A"
                  : "К"}
            </span>
            <span>
              <strong>{user.student_id || labels[user.role]}</strong>
              <small>{labels[user.role]}</small>
            </span>
            <ChevronDown size={16} />
          </Link>
          <button className="logout" onClick={logout}>
            <LogOut size={16} /> Выйти из аккаунта
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-only"
              ref={menuButton}
              aria-label="Открыть меню"
              aria-expanded={open}
              aria-controls="main-sidebar"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </button>
            <span>
              Кампус /{" "}
              <b>
                {user.student
                  ? `${user.student.floor_id} этаж · комната ${user.student.room}`
                  : labels[user.role]}
              </b>
            </span>
          </div>
          <div className="topbar-right">
            <span className="current-date">
              {new Date().toLocaleDateString("ru-RU", {
                timeZone: "Europe/Saratov",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <Link
              className="icon-button notification-button"
              aria-label="Уведомления"
              to="/notifications"
            >
              <Bell size={20} />
              {user.unread > 0 && <span />}
            </Link>
            <Link
              className="small-avatar"
              aria-label="Мой профиль"
              to="/profile"
            >
              <UserRound size={18} />
            </Link>
          </div>
        </header>
        <main id="content" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="workspace-footer">
          <span>HIVE DORM · Университетское общежитие</span>
          <span>Демонстрационные правила PTS</span>
        </footer>
      </div>
    </div>
  );
}
