# Test report

Date: December 3, 2026, Saratov. Runtime: local Node 24.23.0. Browser: installed Microsoft Edge (Playwright, headless). The application was checked as a locally served production build; development startup was also exercised.

## Automated results

| Check | Result |
| --- | --- |
| `npm install` | Successful |
| `npm run db:seed`, repeated | 72 students, 776 visits, 521 historical duties, 403 completed, 118 overdue; no duplicates |
| `npm test` | **32 passed, 0 failed** |
| `npm run build` | TypeScript check and Vite production build successful |
| `npm run test:e2e` | **7 passed, 0 failed** |
| `npm audit --omit=dev` | 0 known vulnerabilities at verification |
| Frontend source design detector | `[]` |
| Targeted computed text contrast | No findings on student dashboard, commandant analytics, administrator settings |
| Archive/source byte comparison | All four files unchanged, SHA-256 recorded in DATABASE.md |

Production bundle is split into application, React runtime, Motion and chart chunks. No build chunk exceeds the default 500 KB warning threshold. Fonts are local WOFF2 assets. These are build checks, not a measured performance or accessibility certification.

## Backend coverage

The 32 tests cover exact source counts and source IDs, 18 residents per floor, unknown historical completion timestamps, repeated import, role preservation, all 72 student logins and both employee accounts, bcrypt and hashed sessions, cookie flags, logout, CSRF origin rejection, direct API authorization, administrator/representative duty-approval rejection, cross-floor rejection, unknown physical occupancy, concurrent allocation, FIFO, duplicate entries and sessions, readiness expiry, manually observed occupancy, reservation overlap and activation priority, non-rewarded submission, one approval reward, delayed review protection, one overdue penalty, late completion, rejection/resubmission, extra-work limits, immutable/compensating ledger behavior, exact score initialization, ranking privacy, reviewed vacancy enforcement, exact analytics, rule versioning, session revocation, reports, close/reopen persistence, queue details and staff exception reasons, immutable historical outcomes after later completion, duplicate additional opportunities, cancellation, and separately versioned community-help rewards.

Databases are isolated in memory or temporary directories. The restart test closes and reopens a file-backed SQLite store and verifies operational state and historical counts. It does not merely test a frontend cache.

## Browser coverage

1. Student signs in, sees real account data, joins/leaves a queue, makes/cancels a reservation, submits a duty, and submits a relocation application.
2. Commandant approves the student's work, confirms zone occupancy, reviews and approves relocation, opens real analytics and filters kitchen visits to 427.
3. Another student receives the live call, confirms readiness, starts a session, reloads the browser, and finishes the persisted session.
4. Floor representative reports a problem and sees exactly 18 scoped residents, without unrelated-floor residents.
5. Administrator changes a rule, assigns a representative, and verifies both changes in the audit log.
6. All 27 specified authenticated routes are opened under the appropriate roles; no page runtime errors, API failures, console errors or document overflow occur.
7. Student dashboard is exercised at 1440, 1024, 768, 390 and 320 px, plus mobile menu navigation, keyboard focus and reduced-motion rendering.

Browser tests run sequentially as an explicit demonstration workflow in a fresh temporary database on port 3101. They do not modify the working database. Screenshots wait for font loading and toast dismissal and capture the full document from the top. Traces and failure screenshots are retained only for failures under ignored `test-results/`.

## Visual evidence

| Screenshot | Verified surface |
| --- | --- |
| `screenshots/login-desktop.png` | Sign-in and university identity |
| `screenshots/student-desktop.png` | Current facilities, duties, score and real activity chart |
| `screenshots/student-mobile.png` | 390px stacked workspace |
| `screenshots/student-tablet.png` | 768px workspace |
| `screenshots/student-chores.png` | Submitted duty and verification state |
| `screenshots/queue-session.png` | Active persisted usage session |
| `screenshots/commandant-desktop.png` | Commandant overview and review request |
| `screenshots/floor-desktop.png` | Representative scope and actual report |
| `screenshots/analytics-desktop.png` | Exact imported counts, distributions, heatmap and fairness |
| `screenshots/admin-settings.png` | Configurable, versioned demonstration rules |

The visual pass corrected small metadata, text contrast, mobile sidebar focus, ambiguous dropdown labels and a mobile stretching/clipping defect. The final screenshots reflect the corrected build. Review disposition is recorded separately in VISUAL_REVIEW.md.

## Limits of verification

The browser suite validates the Chromium/Edge engine, not Safari or Firefox. It does not simulate physical dormitory use, university authentication, human task verification, long-running load, hardware access, or multi-instance deployment. No real student identity was introduced. Current operational data and demo vacancies remain distinct from the original CSV. See README.md for actual MVP scope and known limitations.
