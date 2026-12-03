import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../server/src/database/db.ts";
import { seed } from "../server/src/database/seed.ts";
import { createApp } from "../server/src/app.ts";
const directory = mkdtempSync(join(tmpdir(), "hive-e2e-"));
const store = new Store(join(directory, "test.sqlite"));
seed(store);
const server = createApp(store).listen(3101, "127.0.0.1", () =>
  console.log("E2E production server http://127.0.0.1:3101"),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(() => {
      store.close();
      rmSync(directory, { recursive: true, force: true });
      process.exit();
    }),
  );
