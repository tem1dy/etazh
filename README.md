# HIVE DORM

A working Russian-language dormitory management application for SSTU. React and Vite serve a shared workspace for students, floor representatives, the commandant, and administrators. Express enforces permissions and stores application data in a single SQLite file.

## Run on Windows

From the project directory in PowerShell:

```powershell
npm install
npm run db:seed
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The API runs on port 3001. `dev` starts both processes and watches frontend and backend changes.

Node.js 24 is the intended runtime. The project installs a local Node 24 binary and the command launcher uses it without changing your system Node installation. A current system Node/npm installation is required to run `npm install`; the project was installed from system Node 22.23.2 and verified with local Node 24.23.0. All fonts are self-hosted.

For a production build and local serving:

```powershell
npm run build
npm start
```

Open [http://127.0.0.1:3001](http://127.0.0.1:3001). The Express server serves the built application and supports direct navigation to every client route. Keep the complete installation, including the TypeScript runtime (`tsx`), for `npm start`.

Optional environment settings are documented in `.env.example`; copy it to `.env` to override the port or database path. The default database is `data/hive-dorm.sqlite`. Startup applies numbered migrations but never seeds or resets application data. Stop development with Ctrl+C before using production mode on the same port.

## Demo credentials

**These public demonstration credentials are unsuitable for production.** There is no public registration. All 72 student IDs are valid usernames, with one account per source student. No personal names have been invented.

| Role | Username | Password |
| --- | --- | --- |
| Student | `S002` | `HiveDemo!2026` |
| Floor representative, floor 1 | `S001` | `HiveDemo!2026` |
| Commandant | `commandant` | `HiveDemo!2026` |
| Administrator | `admin` | `HiveDemo!2026` |

Other imported students (`S003`–`S072`) use the same demo password. `S001` remains a student and has floor representative permissions. Passwords are stored as bcrypt hashes. Sessions use random opaque HttpOnly, SameSite cookies; only SHA-256 token hashes are stored in SQLite. An administrator can reset passwords, block accounts, create employee accounts, and assign roles. Account changes revoke the affected sessions.

For a fresh seed you can set `DEMO_PASSWORD` to a different password; an idempotent re-import intentionally leaves existing passwords, roles and operational records intact. Public demo credentials in the login helper describe only the default seed.

## Try a complete workflow

1. Sign in as `commandant`. Open **Кухни и душевые**, choose a zone, and **Уточнить занятость**. Mark it open with zero unregistered occupants and provide an observation reason. Zones begin as **Неизвестно** because the CSV does not establish current occupancy.
2. Sign in as `S002`. Join the same zone's queue, confirm **Я готов**, start the session, then finish it. A second resident receives the next call. The interface polls every five seconds.
3. Open **Мои дежурства** and submit the clearly labelled demonstration duty. Sending an account of the work does not award points.
4. As commandant, open **Проверка работ** and approve or reject the submission. Approval adds one ledger transaction; rejection needs a reason and allows resubmission.
5. As student, inspect **Мой профиль**, **Рейтинг PTS**, and **Переселение**. Submit an application for a demo vacancy. The commandant or administrator reviews it through explicit status transitions and cannot approve beyond configured capacity.
6. As floor representative, report a problem or propose an extra duty on **Мой этаж**. As commandant, resolve the report or create the proposed work. As administrator, inspect the audit log and configure future point values.

Use separate browser profiles or sign out when switching roles. Authentication is genuinely session-based; the application does not implement a client-side role switch.

## Source data and import

The original files from `01-smart-dorm.zip` are stored unchanged in `data/source/01-smart-dorm/`. Source documentation was read before schema design. The importer is transactional and idempotent, preserves student and duty IDs, translates Russian statuses explicitly, and preserves legitimately identical visit rows using a content hash and occurrence number.

| Historical measure | Imported |
| --- | ---: |
| Students / floors | 72 / 4 |
| Students per floor | 18 |
| Registered visits | 776 |
| Kitchen / shower visits | 427 / 349 |
| Assigned duties | 521 |
| Completed / overdue duties | 403 / 118 |
| Duty completion rate | 77.4% |

Historical coverage is **November 2–29, 2026**, in Saratov local time (UTC+4). These are registered visit events, not occupancy measurements. No waiting time or use duration is inferred from them. Historical completion and approval timestamps remain null. `original_status` preserves the immutable imported duty outcome if a historical overdue duty is later completed. Historical analytics use that snapshot; current ranking uses current responsibilities and ledger totals.

Initial PTS = `20 × historical completed duties − 15 × historical overdue duties − 25 × source violations`. Completed historical duties are treated as on time for this demonstration, because completion timestamps were not supplied. The aggregate `chores_completed_pct` is displayed as source information and never rewarded again. Aggregate source violations are represented as derived historical records with unknown dates and unknown circumstances, not invented incident details.

Two current demo duties, a welcome notification, a second demo dormitory, and two explicitly labelled demo relocation options are seeded separately from the historical dataset. **Zone capacity 1 is an initial configurable application setting, not a fact from the CSV.** No fabricated activity populates charts.

## Implemented functionality

- All requested student, representative, commandant and administrator routes, with a shared responsive Russian interface, local Golos Text, Lucide icons, Recharts and reduced-motion-aware Motion interactions.
- Backend RBAC, floor scoping, session revocation, login throttling, input validation, parameterized SQL, origin checks, security headers and no-store API responses.
- Atomic FIFO queues, independent capacity, readiness deadlines, reservations, notifications, session start/finish, cancellation, audited staff exceptions and manually observed occupancy, including residents without an online entry.
- Mandatory and additional duties, custom duty types, community-help activities, claims, text reports, commandant-only review, overdue processing, cancellation, preserved lateness and review-delay protection.
- Append-only PTS ledger, versioned rules, single rewards and penalties, compensating corrections, monthly extra-point limits, one initial active extra duty per resident and duplicate-opportunity prevention.
- Privacy-limited deterministic ranking and human-reviewed relocation applications with vacancy enforcement.
- Historical visits, floor/zone/type totals, hourly and weekday distributions, a weekday/hour heatmap, date trends, quieter-window recommendations, workload distribution and imbalance explanations, overdue comparisons, current PTS distribution and ranking overview. All requested filters are supported.
- Representative reports and proposals, resident lists, violation registration, account/role management, dormitory names, room numbers, zone capacity, demo vacancy configuration, settings and audit history.

The schema and tradeoffs are documented in [DATABASE.md](docs/DATABASE.md), [ARCHITECTURE.md](docs/ARCHITECTURE.md), [BUSINESS_RULES.md](docs/BUSINESS_RULES.md), and [DESIGN.md](docs/DESIGN.md).

## Verification

```powershell
npm test
npm run build
npm run test:e2e
```

Backend tests use isolated SQLite databases. End-to-end tests use an isolated temporary database and an actual production build, served on port 3101. They use the installed Microsoft Edge browser; change `channel` in `playwright.config.ts` if a different installed Chromium browser is preferred. The application database is never reset by tests.

See [TEST_REPORT.md](docs/TEST_REPORT.md) for results, evidence, and test scope. Screenshots of the [student dashboard](docs/screenshots/student-desktop.png), [mobile dashboard](docs/screenshots/student-mobile.png), [commandant workspace](docs/screenshots/commandant-desktop.png), [analytics](docs/screenshots/analytics-desktop.png), and other interfaces are in `docs/screenshots/`. They show the deterministic demonstration workflow, so later screenshots may include an approved duty, a changed score, or a confirmed zone. They are not source CSV records.

Git was initialized and changes were committed in meaningful stages. Run `git log --oneline` to inspect the full local history. Runtime databases, session data, `.env`, build outputs and dependency directories are ignored.

## Known limitations

- This is a local, single-server hackathon MVP. It has no hardware access control, sensors, university SSO, email/SMS delivery, external infrastructure, or claim of physical enforcement. Occupancy depends on truthful observations and residents finishing sessions. Exceeding an estimated session end does **not** silently release an occupied place.
- The imported four-floor structure is fixed for this MVP. Administrators can manage accounts, floor representatives, dormitory names, room numbers, zone capacity and relocation places; adding/removing floors, rooms and physical zones is not exposed as a complete structure editor. Additional demo dormitories currently serve relocation configuration.
- Duty evidence is a text report. Uploads, photographs and independent proof verification are outside this MVP. Review remains the commandant's responsibility. Limits reduce point farming but cannot prove a physical task occurred.
- Relocation completion records an administrative decision; updating a student's physical accommodation is an administrative follow-up, not an automated move between the source dataset and demo dormitory.
- Estimates use configured session lengths, capacity and queue order. Historical recommendations reflect visit frequency, not measured waiting time. Current PTS charts are explicitly labelled current and are not time-travel reconstructions of the November balance.
- Deadline processing runs every five seconds while the server is alive and recovers persisted deadlines on the next authenticated API call/startup. In-app notifications require the application to be opened or polled.
- The HTTP listener binds to loopback. Before a real deployment, replace demo credentials, use HTTPS and `COOKIE_SECURE=true`, and supply university-approved rules, housing inventory and operating procedures. The current PTS values are not official SSTU policy.
