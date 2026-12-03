import { Store } from "../server/src/database/db.ts";
import { seed } from "../server/src/database/seed.ts";
const store = new Store();
try {
  console.log("Imported source data (idempotent):", seed(store));
  console.log(
    "Demo credentials: see README.md. Demo passwords are unsuitable for production.",
  );
} finally {
  store.close();
}
