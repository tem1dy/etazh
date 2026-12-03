import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const require = createRequire(import.meta.url);
const local = new URL("../node_modules/node/bin/node.exe", import.meta.url);
const localUnix = new URL("../node_modules/node/bin/node", import.meta.url);
const node = existsSync(local)
  ? local
  : existsSync(localUnix)
    ? localUnix
    : process.execPath;
const run = (args, env = {}) =>
  spawn(node instanceof URL ? fileURLToPath(node) : node, args, {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
const mode = process.argv[2];
const children = [];
if (mode === "dev") {
  children.push(
    run([
      "--watch",
      "--env-file-if-exists=.env",
      "--import",
      "tsx",
      "server/src/app.ts",
    ]),
  );
  children.push(
    run([
      join(dirname(require.resolve("vite/package.json")), "bin/vite.js"),
      "--config",
      "client/vite.config.ts",
    ]),
  );
} else if (mode === "seed")
  children.push(run(["--import", "tsx", "scripts/seed.ts"]));
else if (mode === "start")
  children.push(
    run(["--env-file-if-exists=.env", "--import", "tsx", "server/src/app.ts"], {
      NODE_ENV: "production",
    }),
  );
else if (mode === "test")
  children.push(run(["--import", "tsx", "--test", "tests/backend.test.ts"]));
else throw new Error("Unknown command");
let stopping = false;
for (const child of children)
  child.on("exit", (code) => {
    if (!stopping) {
      stopping = true;
      children.forEach((c) => c.kill());
      process.exitCode = code || 0;
    }
  });
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    stopping = true;
    children.forEach((c) => c.kill());
  });
