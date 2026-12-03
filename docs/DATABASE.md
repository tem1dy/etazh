# Database

Default runtime file: `data/hive-dorm.sqlite`, ignored by Git. SQLite foreign key enforcement, WAL and a five-second busy timeout are enabled on every connection. Parameterized statements are used for application values. Migrations are numbered SQL files, applied once inside transactions and recorded in `migrations`. Reopening the server does not import data again.

## Tables

| Table | Purpose and constraints |
| --- | --- |
| `users` | Unique case-insensitive login, bcrypt hash, role, optional unique student, representative floor, disabled flag |
| `students` | Preserved source ID, room/floor foreign keys, GPA, source aggregates and provenance |
| `sessions` | Token hash primary key, user foreign key and persistent expiration |
| `dormitories`, `floors`, `rooms` | Source building structure; explicitly flagged demo dormitories |
| `zones` | Preserved source zone ID, type, floor, configurable capacity, observation state and accountable observer |
| `access_logs` | Historical or application event, UTC time, preserved local time, optional student and zone |
| `queue_entries` | FIFO entries with lifecycle timestamps; partial unique index allows one active entry per student |
| `reservations` | Persistent zone/student windows and lifecycle state; overlap checked inside a write transaction |
| `usage_sessions` | Actual start/finish, estimated end, optional queue entry/student, manual observer and reason; one active session per known student |
| `chores`, `chore_types` | Preserved duty ID, task, student/floor, classification, timestamps, current and immutable original status, evidence, review and lateness |
| `violations` | Confirmed new incidents or explicitly derived aggregate source incidents; historical dates remain null |
| `point_rules` | Configurable point values with incrementing version |
| `point_transactions` | Append-only ledger with student, amount, rule/version, actor/process, relation, unique business key and optional compensation link |
| `relocation_places` | Configured vacancy capacity, description and explicit demo flag |
| `relocation_applications` | Reviewed state machine and decision reason; one active application per student |
| `notifications` | Account-scoped in-app messages and read timestamps |
| `audit_logs` | Actor, action, entity, JSON reason/details and timestamp |
| `settings` | SQLite-backed session lengths, readiness window and extra-point limits |
| `floor_reports` | Scoped problem reports and duty proposals, with resolution audit |
| `migrations` | Applied schema versions and migration timestamp |

## Provenance and imports

`source='historical'` identifies imported facts. New operations use `source='application'`. Seeded current demo duty IDs begin with `demo-` and their descriptions explicitly identify them as demonstration tasks. Relocation sample inventory has `is_demo=1`.

Student IDs (`S001` etc.) and duty IDs (`D0023` etc.) are not renumbered. A historical visit ID hashes the original row plus its occurrence number: retrying the import does not duplicate records, while legitimately identical rows are retained. The importer preserves source files byte for byte and validates relationships through SQLite foreign keys.

Historical due dates use the end of the source local day: `23:59:59+04:00`, normalized to UTC. The source supplies no assignment or completion timestamps, so those stay null. Recorded overdue metadata denotes the source deadline/outcome, not a fabricated observation time. `original_status` cannot be changed after it is populated. Historical analytics read it, while operational duties and the current ranking use current status.

`point_transactions` rejects UPDATE and DELETE through triggers. Business keys make each historical import reward, overdue penalty, approval reward and compensation unique. The ledger records the applied numeric amount and version; changing rules cannot rewrite earlier balances. There is no permanently stored ranking column. SQL sums and deterministic tie-breaks calculate current positions.

## Source checksum verification

The extracted files were compared directly to their entries in the provided ZIP. All were unchanged.

| File | SHA-256 |
| --- | --- |
| students.csv | `fc4b3387bb99b2dee8f42c5201c55a04606cc88485ad8d7fda6b643fedbff9f0` |
| access_logs.csv | `cf6d7cc9071a1a50d6ad3e91256c2590cf306d30125736ab4ff9867ff2242eb6` |
| chores_schedule.csv | `60f2e9a2bec48d7b3f3f78fb373dde643ceeec51ef3d4211e90d28c96ad5b635` |
| README.txt | `90837eb12a1a70cd110197cb7450619a6b29dcd6b519732653210492946a1204` |

## Additive redesign migrations

`004_restrooms_and_reviews.sql` rebuilds the constrained `zones.type` table with kitchen/shower/restroom while copying every original zone and retaining references. Foreign keys are temporarily disabled outside BEGIN only for this SQLite table rebuild, checked before commit, and re-enabled in finally. One application-source UNKNOWN restroom with configurable initial capacity 1 is created per existing floor. Fresh seed and administrator-created floors also receive restroom zones; this configuration is not imported historical inventory.

The migration adds `chores.approved_role`, `duty_reviews` (actor/role, duty/student/floor, decision, reason, ledger reference and timestamp), and `assistance_requests` (private student/floor, OPEN/RESOLVED and resolution metadata). An index permits one OPEN assistance request per resident. Existing accountable application approvals are carried into review history; their former authority was commandant-only. Imported historical completions still have no invented reviewer or approval time.

`005_etazh_branding.sql` replaces the prior product name in notification text. The database filename and session cookie remain compatible with existing installations.

Before migration the working database was copied through SQLite's backup API to `data/backups/before-etazh-2026-12-03.sqlite`. `DATA_PRESERVATION.json` compares all pre-existing operational/source fields and records no changed users, students, access logs, duties, point rows, rules, rooms, floors or dormitories. The original source zone IDs remain present and `PRAGMA foreign_key_check` returns no rows. Backups and runtime database files are excluded from Git.
