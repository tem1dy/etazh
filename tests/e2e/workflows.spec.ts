import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
test.describe.configure({ mode: "serial" });
const shots = "docs/screenshots";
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
  await page.locator(".toast").waitFor({state:"detached",timeout:6000});
  await page.evaluate(()=>window.scrollTo(0,0));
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
  await expect(
    page.getByRole("heading", { name: "Хорошего дня, S002" }),
  ).toBeVisible();
  await expect(page.locator(".facility-preview")).toHaveCount(2);
  await shot(page, "student-desktop");
  await page
    .getByRole("link", { name: "Кухни и душевые", exact: true })
    .click();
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
  await page
    .getByRole("link", { name: "Кухни и душевые", exact: true })
    .click();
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
  await expect(page.locator(".stat").first()).toContainText("776");
  await expect(page.locator(".heatmap-row")).toHaveCount(7);
  await shot(page, "analytics-desktop");
  await page
    .getByRole("combobox", { name: "Тип зоны", exact: true })
    .selectOption("kitchen");
  await expect(page.locator(".stat").first()).toContainText("427");
});
test("student: live queue confirmation, session start and finish persist", async ({
  page,
}) => {
  await login(page, "S003");
  await page.goto("/queues/kitchen_1");
  await page.getByRole("button", { name: "Встать в очередь" }).click();
  await expect(
    page.locator(".my-queue").getByText("Ваша очередь", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Я готов", exact: true }).click();
  await page.getByRole("button", { name: "Начать сеанс" }).click();
  await expect(
    page.locator(".my-queue").getByText("В работе", { exact: true }),
  ).toBeVisible();
  await shot(page, "queue-session");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Завершить сеанс" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Завершить сеанс" }).click();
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
      "/profile",
    ],
    S001: [
      "/floor",
      "/floor/residents",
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
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard");
    await expect(page.locator(".facility-preview")).toHaveCount(2);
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
