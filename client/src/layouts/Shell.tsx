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
import { AnimatePresence, motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { AppContext } from "./context";
import { labels } from "../components/ui";

export function Brand() {
  return (
    <span className="brand">
      <svg
        className="etazh-mark"
        width="29"
        height="29"
        viewBox="0 0 32 32"
        aria-hidden="true"
      >
        <path fill="currentColor" d="M3 22h8v7H3zm9-9h8v16h-8zm9-10h8v26h-8z" />
      </svg>
      <span>Этаж</span>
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
    ["/dashboard", "Сегодня", LayoutDashboard],
    ["/queues", "Пространства", CookingPot],
    ["/chores", "Мои дежурства", ClipboardList],
    ["/ranking", "Рейтинг PTS", Trophy],
    ["/relocation", "Переселение", Building2],
    ["/analytics", "Аналитика", ChartNoAxesCombined],
  ];
  const rep: Item[] = [
    ["/floor", "Мой этаж", Building2],
    ["/floor/residents", "Жители этажа", Users],
    ["/floor/chores", "Дежурства этажа", ClipboardList],
    ["/floor/reviews", "Проверка работ", ClipboardCheck],
    ["/floor/queues", "Управление зонами", CookingPot],
    ["/floor/analytics", "Аналитика этажа", ChartNoAxesCombined],
  ];
  const command: Item[] = [
    ["/commandant", "Общежитие", LayoutDashboard],
    ["/commandant/students", "Жители", Users],
    ["/commandant/chores", "Дежурства", ClipboardList],
    ["/commandant/reviews", "Проверка работ", ClipboardCheck],
    ["/commandant/violations", "Нарушения", Flag],
    ["/commandant/queues", "Пространства", CookingPot],
    ["/commandant/analytics", "Аналитика", ChartNoAxesCombined],
    ["/commandant/relocation", "Переселение", Building2],
  ];
  const admin: Item[] = [
    ["/admin", "Управление", LayoutDashboard],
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
        : user.role === "FLOOR_REP"
          ? rep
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
        {(location.pathname === path ||
          (path === "/queues" && location.pathname.startsWith("/queues/"))) && (
          <motion.span
            className="nav-indicator"
            layoutId="nav-selected"
            transition={{ duration: 0.18 }}
          />
        )}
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
      <motion.aside
        initial={false}
        animate={{ x: isMobile && !open ? "-105%" : 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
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
        <nav>
          {renderNav(main)}
          {user.role === "FLOOR_REP" && (
            <>
              <div className="nav-label">Личное</div>
              {renderNav(
                student.filter(([path]) =>
                  ["/dashboard", "/ranking", "/relocation"].includes(path),
                ),
              )}
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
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
      </motion.aside>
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
            <Link to="/" className="mobile-only header-brand">
              <Brand />
            </Link>
          </div>
          <div className="topbar-right">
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
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.14 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
