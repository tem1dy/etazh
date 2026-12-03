import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  CookingPot,
  ShowerHead,
  ClipboardCheck,
  Trophy,
  Building2,
  ChartNoAxesCombined,
  ArrowUpRight,
  Check,
  Clock3,
} from "lucide-react";
import { Brand } from "../layouts/Shell";
import { AppContext } from "../layouts/context";

const tabs = [
  { id: "queues", label: "Очереди", icon: CookingPot },
  { id: "chores", label: "Дежурства", icon: ClipboardCheck },
  { id: "points", label: "Рейтинг", icon: Trophy },
  { id: "relocation", label: "Переселение", icon: Building2 },
  { id: "analytics", label: "Аналитика", icon: ChartNoAxesCombined },
];
export default function Landing() {
  const { user } = useContext(AppContext),
    [tab, setTab] = useState("queues"),
    reduce = useReducedMotion();
  const target = user.id
    ? user.role === "ADMIN"
      ? "/admin"
      : user.role === "COMMANDANT"
        ? "/commandant"
        : user.role === "FLOOR_REP"
          ? "/floor"
          : "/dashboard"
    : "/login";
  const enter = {
    initial: reduce ? false : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, ease: "easeOut" as const },
  };
  return (
    <div className="public-page">
      <header className="public-header">
        <Link to="/" aria-label="Этаж — главная">
          <Brand />
        </Link>
        <nav aria-label="О сервисе">
          <a href="#product">Возможности</a>
          <Link to={target} className="button">
            {user.id ? "В кабинет" : "Войти"}
          </Link>
        </nav>
      </header>
      <main className="public-main">
        <section className="landing-hero">
          <motion.div className="landing-copy" {...enter}>
            <h1>
              Общежитие
              <br />
              без лишнего
              <br />
              <span>ожидания.</span>
            </h1>
            <motion.p
              {...enter}
              transition={{ duration: 0.45, delay: reduce ? 0 : 0.09 }}
            >
              Общие пространства, дежурства и ваш вклад в жизнь общежития — в
              одном месте.
            </motion.p>
            <motion.div
              {...enter}
              transition={{ duration: 0.45, delay: reduce ? 0 : 0.16 }}
            >
              <Link to={target} className="button">
                Открыть кабинет
                <ArrowUpRight size={18} />
              </Link>
            </motion.div>
          </motion.div>
          <motion.div
            className="product-preview"
            {...enter}
            transition={{ duration: 0.5, delay: reduce ? 0 : 0.12 }}
          >
            <div className="preview-toolbar">
              <Brand />
              <span>Пример интерфейса</span>
            </div>
            <div className="preview-content">
              <div className="preview-heading">
                <h2>
                  {tab === "queues"
                    ? "Сегодня"
                    : tab === "chores"
                      ? "Дежурства"
                      : tab === "points"
                        ? "Мой рейтинг"
                        : tab === "relocation"
                          ? "Переселение"
                          : "Посещения по часам"}
                </h2>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={tab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  {tab === "queues" ? (
                    <>
                      <div className="preview-zone">
                        <span className="facility-icon">
                          <CookingPot size={23} />
                        </span>
                        <span>
                          <strong>Кухня</strong>
                          <small>Первый этаж</small>
                        </span>
                        <span className="preview-status">
                          <i />
                          Свободно
                        </span>
                      </div>
                      <div className="preview-zone">
                        <span className="facility-icon shower">
                          <ShowerHead size={23} />
                        </span>
                        <span>
                          <strong>Душевая</strong>
                          <small>Перед вами 2 человека</small>
                        </span>
                        <span className="preview-wait">≈ 30 мин</span>
                      </div>
                      <div className="preview-next">
                        <ClipboardCheck size={19} />
                        <span>
                          <strong>Следующее дежурство</strong>
                          <small>Уборка кухни · завтра</small>
                        </span>
                        <span className="preview-check">
                          <Check size={18} />
                        </span>
                      </div>
                    </>
                  ) : tab === "chores" ? (
                    <div className="preview-task">
                      <ClipboardCheck size={29} />
                      <h3>Уборка кухни</h3>
                      <p>Работа отправлена на проверку.</p>
                      <span className="status pending_review">
                        <span className="status-dot" />
                        На проверке
                      </span>
                      <div className="preview-task-note">
                        После подтверждения баллы появятся в истории.
                      </div>
                    </div>
                  ) : tab === "points" ? (
                    <div className="preview-ranking">
                      <Trophy size={30} />
                      <h3>Прозрачный приоритет</h3>
                      <p>
                        За выполненные дежурства — PTS.
                        <br />
                        Все начисления можно проверить.
                      </p>
                      <div>
                        <span>Дежурство в срок</span>
                        <strong>+20 PTS</strong>
                      </div>
                      <div>
                        <span>Дополнительная помощь</span>
                        <strong>+10 PTS</strong>
                      </div>
                    </div>
                  ) : tab === "relocation" ? (
                    <div className="preview-task">
                      <Building2 size={30} />
                      <h3>Место в другой комнате</h3>
                      <p>
                        Доступные варианты, рейтинг и решение администрации.
                      </p>
                      <div className="preview-process">
                        <span>Заявка</span>
                        <i />
                        <span>Проверка</span>
                        <i />
                        <span>Решение</span>
                      </div>
                    </div>
                  ) : (
                    <div className="preview-analytics">
                      <Clock3 size={28} />
                      <h3>Выберите время потише</h3>
                      <p>
                        Посещения по этажам и часам помогают спланировать день.
                      </p>
                      <div className="preview-hour-options">
                        <span>Этаж</span>
                        <span>День недели</span>
                        <span>Час</span>
                      </div>
                      <small>
                        Рекомендации основаны на зарегистрированных посещениях.
                      </small>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </section>
        <section id="product" className="landing-product">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            viewport={{ once: true, amount: 0.2 }}
          >
            <div className="landing-product-head">
              <h2>Как работает Этаж</h2>
            </div>
            <div
              className="landing-tabs"
              role="tablist"
              aria-label="Возможности сервиса"
            >
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  role="tab"
                  key={id}
                  id={`landing-tab-${id}`}
                  aria-selected={tab === id}
                  aria-controls="feature-description"
                  onClick={() => setTab(id)}
                  className={tab === id ? "selected" : ""}
                >
                  <Icon size={20} />
                  {label}
                  {tab === id && (
                    <motion.span layoutId="landing-tab-indicator" />
                  )}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                id="feature-description"
                role="tabpanel"
                aria-labelledby={`landing-tab-${tab}`}
                key={tab}
                className="feature-description"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                <strong>
                  {tab === "queues"
                    ? "Займите очередь, пока занимаетесь своими делами."
                    : tab === "chores"
                      ? "Знайте свой срок. Отправьте работу на проверку."
                      : tab === "points"
                        ? "Ваш вклад виден в рейтинге и истории баллов."
                        : tab === "relocation"
                          ? "Подайте заявку и следите за решением."
                          : "Найдите спокойное время по истории посещений."}
                </strong>
                <p>
                  {tab === "queues"
                    ? "Кухни и душевые — с очередью. Туалеты — с быстрым поиском ближайшего свободного."
                    : tab === "chores"
                      ? "Проверить работу может староста вашего этажа или комендант."
                      : tab === "points"
                        ? "Баллы учитываются при переселении и не меняют порядок обычной очереди."
                        : tab === "relocation"
                          ? "Доступные места и окончательное решение остаются за администрацией."
                          : "Графики показывают регистрации посещений, а не физическую занятость."}
                </p>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </section>
      </main>
      <footer className="public-footer">
        <p>
          Учебная демоверсия на синтетических данных. Неофициальный
          университетский сервис.
        </p>
      </footer>
    </div>
  );
}
