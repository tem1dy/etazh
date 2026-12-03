# Architecture

HIVE DORM is a local monorepo with a single React application, Express server and SQLite database. Workspace dependencies are managed by the root package lock. The server runs under Node 24 with `node:sqlite`; `tsx` loads TypeScript. No external service is required at runtime.

## Request path

In development Vite proxies `/api` to port 3001. In production Express serves `dist/client` and returns `index.html` for client-side routes. The frontend is a view of server state: cookies establish identity, REST mutations change SQLite records, and polling refreshes zones and notifications approximately every five seconds. Filters and open forms are transient component state. Neither authentication nor application records use localStorage.

API middleware checks same-origin requests, content type, session hash, expiration and account status. Role and ownership checks live inside protected handlers. Floor representatives have a strict assigned-floor boundary. Client route guards improve navigation but are not the authorization boundary.

`GET /api/auth/session` provides an optional identity snapshot (`null` when signed out), avoiding expected 401 console noise during bootstrap. The specified protected `GET /api/auth/me` still returns 401 without a session. Sessions are random 256-bit bearer tokens; only hashes are persisted. Role/account changes invalidate sessions immediately. Public registration is absent.

## Consistency

`Store.tx` executes synchronous `BEGIN IMMEDIATE` transactions. Queue allocation, readiness, session start/finish, reservation creation, duty approval, PTS correction and relocation approval serialize their checks and writes. Foreign keys, partial unique indexes and ledger triggers enforce invariants independently of the UI.

The queue pump first allocates due reservations, then eligible FIFO walk-ins. `joined_at` and insertion `rowid` break sub-millisecond ties without random ID priority. CALLED, CONFIRMED and IN_PROGRESS entries hold capacity. Manually observed sessions hold capacity independently. A walk-in is not called when its configured duration plus readiness period would consume reserved capacity. Starting checks capacity and reservations again.

The deadline process recovers expired calls, reservations and overdue operational duties from SQLite. It runs on startup, every five seconds, and before protected business requests. It does not automatically end usage sessions: an elapsed estimate is insufficient evidence of physical vacancy.

## Modules

| Module | Responsibility |
| --- | --- |
| `server/src/database/*.sql` | Numbered transactional migrations and database constraints |
| `server/src/database/seed.ts` | Unchanged source CSV import and explicit demo setup |
| `server/src/middleware/auth.ts` | Cookie parsing, hashed sessions, origin checks, role middleware |
| `server/src/services/operations.ts` | Queue allocation, reservations, deadlines, ranking |
| `server/src/services/analytics.ts` | Deterministic calculations from filtered stored records |
| `server/src/routes/api.ts` | Validated REST workflows and role/ownership policies |
| `client/src/layouts` | Shared shell, role navigation and application context |
| `client/src/pages` | Operational pages for the four roles |
| `client/src/components` | Form dialog, tables, feedback, status vocabulary and charts |
| `tests` | Isolated backend invariants and production-browser scenarios |

## Operational boundaries

The current process is intentionally single-server. Synchronous SQLite transactions fit a 72-resident demonstration and avoid race-prone asynchronous check/write sequences. This architecture is not a claim of multi-instance throughput. Analytics calculate from actual stored events; they do not infer missing durations. Historical and application events are independently tagged. There are no scheduled external tasks or messages to third parties.
