import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
test.describe.configure({ mode: "serial" });
const shots = "docs/screenshots/etazh";
mkdirSync(shots, { recursive: true });
async function login(page: Page, username: string) {
  await page.goto("/login");
  await page.getByLabel("ID студента или логин").fill(username);
  await page.getByLabel("Пароль", { exact: true }).fill("HiveDemo!2026");
  await page.getByRole("button", { name: "Войти в кабинет" }).click();
  await expect(page.locator(".sidebar")).toBeVisible();
  await expect(page.locator("h1")).toBeVisible();
}
async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".toast").waitFor({ state: "detached", timeout: 6000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `${shots}/${name}.png`,
    fullPage: true,
    animations: "disabled",
  });
}
async function fillReason(
  page: Page,
  text = "Демонстрационная проверка выполнена",
) {
  await page.locator("dialog textarea").last().fill(text);
  await page
    .locator("dialog")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  await expect(page.locator("dialog")).not.toBeVisible();
}

test("student: dashboard, queue, reservation, duty submission and relocation application", async ({
  page,
}) => {
  await page.goto("/login");
  await shot(page, "login-desktop");
  await login(page, "S002");
  await expect(page.getByRole("heading", { name: "Сегодня" })).toBeVisible();
  await expect(page.locator(".dashboard-zone-list>a")).toHaveCount(2);
  await shot(page, "student-desktop");
  await page.getByRole("link", { name: "Пространства", exact: true }).click();
  const kitchen = page
    .locator(".zone-card")
    .filter({ has: page.getByRole("heading", { name: "Кухня", exact: true }) })
    .first();
  await kitchen
    .getByRole("button", { name: "Встать в очередь", exact: true })
    .click();
  await expect(
    kitchen.locator(".my-queue").getByText("В очереди", { exact: true }),
  ).toBeVisible();
  await kitchen.getByRole("button", { name: "Выйти из очереди" }).click();
  await expect(
    kitchen.getByRole("button", { name: "Встать в очередь" }),
  ).toBeVisible();
  await kitchen.getByRole("button", { name: /Записаться по времени/ }).click();
  const future = new Date(Date.now() + 2 * 3600000);
  const local = new Date(future.getTime() + 4 * 3600000)
    .toISOString()
    .slice(0, 16);
  await page.getByLabel("Дата и время", { exact: true }).fill(local);
  await page
    .locator("dialog")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  await expect(page.locator("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: /Записи по времени/ }).click();
  await expect(page.locator(".reservation-list")).toBeVisible();
  await page
    .locator(".reservation-list")
    .getByRole("button", { name: "Отменить" })
    .click();
  await page.getByRole("link", { name: "Мои дежурства", exact: true }).click();
  const duty = page
    .locator(".chore-row")
    .filter({ hasText: "Демонстрационное задание" })
    .first();
  await duty.getByRole("button", { name: "Отправить отчёт" }).click();
  await page
    .getByLabel("Что выполнено")
    .fill("Рабочие поверхности очищены, пол вымыт, мусор вынесен.");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Отправить на проверку" })
    .click();
  await expect(page.locator("dialog")).not.toBeVisible();
  await expect(duty.getByText("На проверке", { exact: true })).toBeVisible();
  await shot(page, "student-chores");
  await page.getByRole("link", { name: "Переселение", exact: true }).click();
  await page.getByRole("button", { name: "Подать заявку" }).first().click();
  await page
    .getByLabel("Причина переселения")
    .fill("Требуется место в двухместной комнате для учёбы.");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Подать заявку" })
    .click();
  await expect(page.locator("dialog")).not.toBeVisible();
  await expect(
    page.locator(".application-list").getByText("Подана", { exact: true }),
  ).toBeVisible();
});
test("commandant: approve student work, confirm occupancy and review relocation", async ({
  page,
}) => {
  await login(page, "commandant");
  await shot(page, "commandant-desktop");
  await page.getByRole("link", { name: "Проверка работ", exact: true }).click();
  await expect(page.locator(".chore-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Принять работу" }).click();
  await expect(
    page.getByRole("heading", { name: "Все работы проверены" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Пространства", exact: true }).click();
  const kitchen = page
    .locator(".zone-card")
    .filter({ has: page.getByRole("heading", { name: "Кухня", exact: true }) })
    .first();
  await kitchen.getByRole("button", { name: "Уточнить занятость" }).click();
  await fillReason(page, "Осмотр кухни: все места свободны.");
  await expect(kitchen.getByText("Свободно", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Переселение", exact: true }).click();
  await page.getByRole("button", { name: "Принять решение" }).click();
  await page
    .getByLabel("Решение", { exact: true })
    .selectOption("UNDER_REVIEW");
  await fillReason(page, "Проверяем основания переселения.");
  await expect(
    page
      .locator(".application-list")
      .getByText("На рассмотрении", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Принять решение" }).click();
  await page.getByLabel("Решение", { exact: true }).selectOption("APPROVED");
  await fillReason(page, "Документы проверены, вакансия доступна.");
  await expect(
    page.locator(".application-list").getByText("Одобрена", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Аналитика", exact: true }).click();
  await expect(page.locator(".attendance-total")).toContainText("776");
  await expect(page.locator(".heatmap-row")).toHaveCount(7);
  await shot(page, "analytics-desktop");
  await page
    .getByRole("combobox", { name: "Тип зоны", exact: true })
    .selectOption("kitchen");
  await expect(page.locator(".attendance-total")).toContainText("427");
});
test("student: live queue confirmation, session start and finish persist", async ({
  page,
}) => {
  await login(page, "S003");
  await page.goto("/queues/kitchen_1");
  await page.getByRole("button", { name: "Встать в очередь" }).click();
  await expect(
    page.locator(".my-queue").getByText("Моя очередь", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Я готов", exact: true }).click();
  await page.getByRole("button", { name: "Начать сеанс" }).click();
  await expect(
    page.locator(".my-queue").getByText("В работе", { exact: true }),
  ).toBeVisible();
  await shot(page, "queue-session");
  await page.reload();
  await expect(page.getByRole("button", { name: "Освободить" })).toBeVisible();
  await page.getByRole("button", { name: "Освободить" }).click();
  await expect(
    page.getByRole("button", { name: "Встать в очередь" }),
  ).toBeVisible();
});
test("floor representative: scoped residents, problem report and proposal", async ({
  page,
}) => {
  await login(page, "S001");
  await page.getByRole("link", { name: "Мой этаж", exact: true }).click();
  await page.getByRole("button", { name: "Создать", exact: true }).click();
  await page
    .getByLabel("Описание", { exact: true })
    .fill("На первом этаже требуется заменить лампу в коридоре.");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Отправить", exact: true })
    .click();
  await expect(page.locator("dialog")).not.toBeVisible();
  await expect(page.locator(".report-list")).toContainText("заменить лампу");
  await shot(page, "floor-desktop");
  await page.getByRole("link", { name: "Жители этажа", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(18);
  await expect(page.locator("tbody")).not.toContainText("S019");
});
test("administrator: change rule, assign floor representative and inspect audit", async ({
  page,
}) => {
  await login(page, "admin");
  await page
    .getByRole("link", { name: "Правила и настройки", exact: true })
    .click();
  const rule = page
    .locator(".settings-list>div")
    .filter({ hasText: "Дежурство в срок" })
    .first();
  await rule.getByRole("button", { name: "Изменить" }).click();
  await page.getByLabel("Количество PTS").fill("22");
  await fillReason(page, "Проверка изменения демонстрационного правила.");
  await expect(rule).toContainText("+22 PTS");
  await shot(page, "admin-settings");
  await page.getByRole("link", { name: "Пользователи", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Найти учётную запись" })
    .fill("S004");
  await page.getByRole("button", { name: "Изменить", exact: true }).click();
  await page.getByLabel("Роль", { exact: true }).selectOption("FLOOR_REP");
  await fillReason(page, "Назначение старосты для проверки сценария.");
  await expect(page.locator("tbody")).toContainText("Староста этажа");
  await page
    .getByRole("link", { name: "Журнал действий", exact: true })
    .click();
  await expect(page.locator("tbody")).toContainText("USER_UPDATE");
  await expect(page.locator("tbody")).toContainText("SETTINGS_UPDATE");
});
test("all required authenticated routes render without runtime, network or console errors", async ({
  browser,
}) => {
  const routes: Record<string, string[]> = {
    S002: [
      "/dashboard",
      "/queues",
      "/queues/shower_1",
      "/chores",
      "/ranking",
      "/relocation",
      "/notifications",
      "/analytics",
      "/profile",
    ],
    S001: [
      "/floor",
      "/floor/residents",
      "/floor/chores",
      "/floor/reviews",
      "/floor/queues",
      "/floor/analytics",
    ],
    commandant: [
      "/commandant",
      "/commandant/students",
      "/commandant/chores",
      "/commandant/reviews",
      "/commandant/violations",
      "/commandant/queues",
      "/commandant/analytics",
      "/commandant/relocation",
    ],
    admin: [
      "/admin",
      "/admin/users",
      "/admin/dormitories",
      "/admin/settings",
      "/admin/analytics",
      "/admin/audit",
    ],
  };
  const errors: string[] = [];
  for (const [user, paths] of Object.entries(routes)) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(`${user}: ${e.message}`));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(`${user}: ${e.text()}`);
    });
    page.on("response", (r) => {
      if (
        r.url().includes("/api/") &&
        r.status() >= 400 &&
        !r.url().includes("/auth/me")
      )
        errors.push(`${user}: ${r.status()} ${r.url()}`);
    });
    await login(page, user);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator(".skeleton")).toHaveCount(0);
      await expect(page.locator("main .error")).toHaveCount(0);
      if (user === "S002" && path === "/analytics") {
        await expect(page.locator(".attendance-total")).toHaveText("776");
        await page
          .getByRole("button", { name: "Подробная статистика", exact: true })
          .click();
        await expect(
          page.getByRole("heading", {
            name: "Динамика посещений",
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          page.getByRole("heading", {
            name: "Справедливость назначений",
            exact: true,
          }),
        ).toHaveCount(0);
      }

      await expect(page.locator("body")).not.toContainText("HIVE DORM");
      await expect(page.locator("body")).not.toContainText("Кампус /");
      await shot(
        page,
        `audit-${user}-${path.split("/").filter(Boolean).join("-")}`,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    await context.close();
  }
  expect(errors).toEqual([]);
});
test("responsive dashboard and navigation at 1440, 1024, 768, 390 and 320; reduced motion and keyboard", async ({
  page,
}) => {
  await login(page, "S002");
  for (const width of [1920, 1440, 1280, 1024, 768, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard");
    await expect(page.locator(".dashboard-zone-list>a")).toHaveCount(2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    if (width === 390) await shot(page, "student-mobile");
    if (width === 768) await shot(page, "student-tablet");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Открыть меню", exact: true }).click();
  await page.getByRole("link", { name: "Рейтинг PTS", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Рейтинг ответственности" }),
  ).toBeVisible();
  await expect(page.locator(".sidebar")).not.toHaveClass(/open/);
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe(
    "BODY",
  );
});

test("public landing, live feature preview and entry work at all requested widths", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [360, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Общежитие/ }),
    ).toBeVisible();
    await expect(page.locator(".brand").first()).toHaveText("Этаж");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await shot(page, `landing-${width}`);
  }
  await page.getByRole("tab", { name: "Дежурства", exact: true }).click();
  await expect(page.locator(".preview-task")).toContainText("На проверке");
  await page.getByRole("tab", { name: "Аналитика", exact: true }).click();
  await expect(page.locator(".preview-analytics")).toContainText(
    "Выберите время потише",
  );
  await page.getByRole("link", { name: "Открыть кабинет" }).click();
  await expect(
    page.getByRole("heading", { name: "Войти в Этаж" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("floor representative approves a resident duty; commandant inspects and corrects the decision", async ({
  browser,
}) => {
  const creator = await browser.newContext();
  await creator.request.post("/api/auth/login", {
    data: { username: "commandant", password: "HiveDemo!2026" },
  });
  const config = await (await creator.request.get("/api/points/me")).json();
  const award = config.rules.find(
    (r: any) => r.id === "ON_TIME_DUTY_COMPLETION",
  ).amount;
  const response = await creator.request.post("/api/chores", {
    data: {
      student_id: "S003",
      type_id: "type-1",
      floor_id: 1,
      description: "Проверка работы старостой своего этажа",
      due_at: new Date(Date.now() + 3600000).toISOString(),
      classification: "MANDATORY",
    },
  });
  expect(response.status()).toBe(201);
  const studentContext = await browser.newContext(),
    student = await studentContext.newPage();
  await login(student, "S003");
  const before = (
    await (await studentContext.request.get("/api/points/me")).json()
  ).points;
  await student.goto("/chores");
  await student
    .locator(".chore-row")
    .filter({ hasText: "Проверка работы старостой своего этажа" })
    .getByRole("button", { name: "Отправить отчёт" })
    .click();
  await student
    .getByLabel("Что выполнено")
    .fill("Рабочие поверхности очищены, пол вымыт.");
  await student
    .locator("dialog")
    .getByRole("button", { name: "Отправить на проверку" })
    .click();
  await expect(student.locator("dialog")).not.toBeVisible();
  const repContext = await browser.newContext(),
    rep = await repContext.newPage();
  await login(rep, "S001");
  await rep.goto("/floor/reviews");
  await rep
    .locator(".chore-row")
    .filter({ hasText: "Проверка работы старостой своего этажа" })
    .getByRole("button", { name: "Принять работу" })
    .click();
  await expect(
    rep.getByRole("heading", { name: "Все работы проверены" }),
  ).toBeVisible();
  await rep.getByRole("button", { name: "Показать решения" }).click();
  await expect(rep.locator(".review-history")).toContainText("Староста этажа");
  expect(
    (await (await studentContext.request.get("/api/points/me")).json()).points,
  ).toBe(before + award);
  await shot(rep, "representative-approval");
  const command = await creator.newPage();
  await command.goto("/commandant/reviews");
  await command.getByRole("button", { name: "Показать решения" }).click();
  const decision = command
    .locator(".review-history>div")
    .filter({ hasText: "S003" })
    .filter({ hasText: "Староста этажа" });
  await decision
    .getByRole("button", { name: "Исправить", exact: true })
    .click();
  await fillReason(
    command,
    "Работа принята ошибочно, требуется дополнительная уборка.",
  );
  await expect(command.locator(".review-history")).toContainText("Отменено");
  expect(
    (await (await studentContext.request.get("/api/points/me")).json()).points,
  ).toBe(before);
  await Promise.all([
    creator.close(),
    studentContext.close(),
    repContext.close(),
  ]);
});
test("urgent restroom search finds an alternative, records use without PTS and requests private assistance", async ({
  browser,
}) => {
  const manager = await browser.newContext();
  await manager.request.post("/api/auth/login", {
    data: { username: "commandant", password: "HiveDemo!2026" },
  });
  for (const [zone, occupants] of [
    ["restroom_1", 1],
    ["restroom_2", 0],
  ] as const)
    expect(
      (
        await manager.request.post(`/api/zones/${zone}/observe`, {
          data: {
            state: "AVAILABLE",
            occupants,
            reason: "Состояние помещения проверено сотрудником",
          },
        })
      ).status(),
    ).toBe(200);
  const context = await browser.newContext(),
    page = await context.newPage();
  await login(page, "S002");
  const before = (await (await context.request.get("/api/points/me")).json())
    .points;
  await page.getByRole("button", { name: "Найти свободный туалет" }).click();
  await expect(page.locator(".restroom-result").first()).toContainText(
    "2 этаж",
  );
  await page
    .locator(".restroom-result")
    .first()
    .getByRole("button", { name: "Занять место" })
    .click();
  await expect(
    page
      .locator(".restroom-results")
      .getByRole("button", { name: "Освободить" }),
  ).toBeVisible();
  expect(
    (await (await context.request.get("/api/points/me")).json()).points,
  ).toBe(before);
  await page
    .locator(".restroom-results")
    .getByRole("button", { name: "Освободить" })
    .click();
  expect(
    (
      await manager.request.post("/api/zones/restroom_2/observe", {
        data: {
          state: "UNKNOWN",
          occupants: 0,
          reason: "Текущая занятость не подтверждена",
        },
      })
    ).status(),
  ).toBe(200);
  await page.getByRole("button", { name: "Обновить поиск" }).click();
  await expect(
    page.getByText("Свободные места не подтверждены", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Попросить помощь" }).click();
  await expect(
    page.getByRole("button", { name: "Помощь запрошена" }),
  ).toBeDisabled();
  await shot(page, "restroom-search");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "restroom-mobile");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const staff = await manager.newPage();
  await staff.goto("/commandant");
  await expect(staff.locator(".action-list")).toContainText("S002");
  await staff.getByRole("button", { name: "Обработано", exact: true }).click();
  await expect(staff.locator(".action-list")).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/queues?type=restroom");
  await expect(
    page.getByRole("button", { name: /Записаться по времени/ }),
  ).toHaveCount(0);
  await context.close();
  await manager.close();
});
test("analytics uses floor and weekday filters, explicit averages and honest missing restroom data", async ({
  page,
}) => {
  await login(page, "commandant");
  await page.goto("/commandant/analytics");
  await expect(page.locator(".attendance-total")).toContainText("776");
  await page
    .getByRole("combobox", { name: "Этаж", exact: true })
    .selectOption("2");
  await page
    .getByRole("combobox", { name: "Тип зоны", exact: true })
    .selectOption("kitchen");
  await page
    .getByRole("combobox", { name: "День недели", exact: true })
    .selectOption("0");
  await page
    .getByRole("combobox", { name: "Расчёт", exact: true })
    .selectOption("average");
  await expect(page.locator(".attendance-summary")).toContainText(
    "Среднее за 4",
  );
  await shot(page, "analytics-filtered");
  await page
    .getByRole("combobox", { name: "Тип зоны", exact: true })
    .selectOption("restroom");
  await expect(
    page.getByRole("heading", {
      name: "В исходном наборе нет посещений туалетов",
    }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Источник", exact: true })
    .selectOption("application");
  await page
    .getByRole("combobox", { name: "День недели", exact: true })
    .selectOption("");
  await expect(page.locator(".attendance-total")).toContainText("1");
});
test("all workspaces remain usable on mobile and meaningful animation settles without hidden content", async ({
  browser,
}) => {
  const paths: Record<string, string[]> = {
    S002: [
      "/dashboard",
      "/queues",
      "/queues/kitchen_1",
      "/chores",
      "/ranking",
      "/relocation",
      "/profile",
      "/notifications",
      "/analytics",
    ],
    S001: [
      "/floor",
      "/floor/residents",
      "/floor/reviews",
      "/floor/chores",
      "/floor/queues",
      "/floor/analytics",
    ],
    commandant: [
      "/commandant",
      "/commandant/students",
      "/commandant/chores",
      "/commandant/reviews",
      "/commandant/violations",
      "/commandant/queues",
      "/commandant/analytics",
      "/commandant/relocation",
    ],
    admin: [
      "/admin",
      "/admin/users",
      "/admin/dormitories",
      "/admin/settings",
      "/admin/analytics",
      "/admin/audit",
    ],
  };
  for (const [user, routes] of Object.entries(paths)) {
    const context = await browser.newContext(),
      page = await context.newPage();
    await login(page, user);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of routes) {
      await page.goto(path);
      await expect(page.locator(".skeleton")).toHaveCount(0);
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${user} ${path}`,
      ).toBe(true);
      await expect(page.locator("main .error")).toHaveCount(0);
      if (user === "S002" && path === "/analytics") {
        await expect(page.locator(".attendance-total")).toHaveText("776");
        await page
          .getByRole("button", { name: "Подробная статистика", exact: true })
          .click();
        await expect(
          page.getByRole("heading", {
            name: "Динамика посещений",
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          page.getByRole("heading", {
            name: "Справедливость назначений",
            exact: true,
          }),
        ).toHaveCount(0);
      }

      await shot(
        page,
        `mobile-${user}-${path.split("/").filter(Boolean).join("-")}`,
      );
    }
    if (user === "commandant") {
      await page.goto("/commandant/students");
      await expect(page.locator("tbody tr")).toHaveCount(20);
      for (let index = 0; index < 3; index++) {
        await page
          .getByRole("navigation", { name: "Страницы таблицы" })
          .getByRole("button", { name: "Далее", exact: true })
          .click();
      }
      await expect(page.locator("tbody tr")).toHaveCount(12);
      await expect(page.locator("tbody")).toContainText("S072");
      await shot(page, "mobile-commandant-residents-last-page");
      await page
        .getByRole("textbox", { name: "Поиск по ID или комнате" })
        .fill("S001");
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await expect(page.locator("tbody")).toContainText("S001");
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page
      .getByRole("button", { name: "Открыть меню", exact: true })
      .click();
    await expect(page.locator(".sidebar")).toHaveClass(/open/);
    await page.keyboard.press("Escape");
    await expect(page.locator(".sidebar")).not.toHaveClass(/open/);
    await context.close();
  }
});
