import express from "express";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { ZodError } from "zod";
import { Store } from "./database/db.ts";
import { api } from "./routes/api.ts";
import { protectOrigin } from "./middleware/auth.ts";
import { tick } from "./services/operations.ts";

export function createApp(store: Store) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' ws://127.0.0.1:5173; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    });
    next();
  });
  app.use(
    "/api",
    (_req, res, next) => {
      res.set("Cache-Control", "no-store");
      next();
    },
    express.json({ limit: "32kb" }),
    protectOrigin,
    api(store),
  );
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "API-маршрут не найден" }),
  );
  const build = resolve("dist/client");
  if (existsSync(build)) {
    app.use(express.static(build));
    app.get("/{*path}", (_req, res) =>
      res.sendFile(resolve(build, "index.html")),
    );
  }
  app.use(
    (
      error: any,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (error instanceof ZodError)
        return res.status(400).json({
          error: "Проверьте поля формы",
          details: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
        });
      if (
        error.code === "ERR_SQLITE_ERROR" &&
        /constraint/i.test(error.message)
      )
        return res
          .status(409)
          .json({ error: "Действие конфликтует с существующей записью" });
      if (!error.status || error.status >= 500) console.error(error);
      res.status(error.status || 500).json({
        error: error.status
          ? error.message
          : "Ошибка сервера. Повторите действие.",
      });
    },
  );
  return app;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const store = new Store();
  const app = createApp(store);
  const port = Number(process.env.PORT || 3001);
  const server = app.listen(port, "127.0.0.1", () =>
    console.log(
      `HIVE DORM API: http://127.0.0.1:${port} · Node ${process.versions.node}`,
    ),
  );
  tick(store);
  const interval = setInterval(() => {
    try {
      tick(store);
    } catch (error) {
      console.error("Deadline processing failed:", error);
    }
  }, 5000);
  interval.unref();
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => {
      clearInterval(interval);
      server.close(() => {
        store.close();
        process.exit();
      });
    });
}
