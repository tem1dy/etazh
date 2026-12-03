import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto("http://127.0.0.1:5173/login");
await page.getByLabel("ID студента или логин").fill(process.argv[2] || "S002");
await page.getByLabel("Пароль", { exact: true }).fill("HiveDemo!2026");
await page.getByRole("button", { name: "Войти в кабинет" }).click();
await page.waitForURL((url) => !url.pathname.includes("login"));
if (process.argv[3]) await page.goto("http://127.0.0.1:5173" + process.argv[3]);
await page.waitForFunction(
  () => document.querySelectorAll(".skeleton").length === 0,
);
console.log(
  JSON.stringify(
    await page.evaluate(() => {
      const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number);
      const mix = (fg, bg) => {
        const a = fg[3] ?? 1;
        return fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
      };
      const luminance = (rgb) =>
        rgb
          .slice(0, 3)
          .map((v) => {
            v /= 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          })
          .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
      const background = (el) => {
        const parents = [];
        for (let p = el; p; p = p.parentElement) parents.unshift(p);
        return parents.reduce(
          (bg, p) => mix(parse(getComputedStyle(p).backgroundColor), bg),
          [255, 255, 255],
        );
      };
      const findings = [];
      for (const el of document.querySelectorAll("body *")) {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const content = Array.from(el.childNodes)
          .filter((n) => n.nodeType === 3)
          .map((n) => n.textContent)
          .join("")
          .trim();
        if (
          !content ||
          !rect.width ||
          !rect.height ||
          rect.right < 0 ||
          ["SCRIPT", "STYLE", "OPTION"].includes(el.tagName) ||
          el.closest(":disabled")
        )
          continue;
        const bg = background(el);
        const fg = mix(parse(style.color), bg);
        const lum = [luminance(bg), luminance(fg)].sort((a, b) => a - b);
        const contrast = (lum[1] + 0.05) / (lum[0] + 0.05);
        const large =
          parseFloat(style.fontSize) >= 24 ||
          (parseFloat(style.fontSize) >= 18.66 && +style.fontWeight >= 700);
        if (contrast < (large ? 3 : 4.5))
          findings.push({
            text: content.slice(0, 60),
            color: style.color,
            background: bg,
            contrast: +contrast.toFixed(2),
            selector: el.className,
          });
      }
      return findings;
    }),
    null,
    2,
  ),
);
await browser.close();
