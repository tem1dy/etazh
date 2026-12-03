# Business rules

## Authority

Students control their own queues, sessions, reservations, reports and applications. A floor representative is also a student and can inspect only their assigned floor, propose work, report problems and assist with occupancy/queues. Only the commandant creates/reviews duties, registers violations and authorizes compensating point corrections. Administrators manage accounts, roles, settings and inventory and can review relocation, but cannot approve duties. A commandant with a linked student profile cannot approve their own work.

Every protected write checks the authenticated role and ownership. Staff exceptions require a documented reason. The source CSVs have no names and public rankings disclose only student ID, position, PTS and a self marker. GPA, rooms, violations and detailed duties are not in the public leaderboard.

## Facility use

Zone states: AVAILABLE, OCCUPIED, MAINTENANCE, UNKNOWN. Source imports begin UNKNOWN. Current OCCUPIED is derived from actual recorded sessions and capacity; no historical event is treated as current occupancy.

Queue states: WAITING → CALLED → CONFIRMED → IN_PROGRESS → COMPLETED. Waiting/called/confirmed entries can be CANCELLED. Unconfirmed calls and confirmed-but-not-started entries EXPIRE after the persisted readiness deadline. Each student can have one active queue entry and one active usage session, with service checks preventing conflicting participation. FIFO depends on arrival order, never PTS.

Initial lengths are shower 15 minutes, kitchen 20 minutes and readiness 5 minutes. Configured values apply to new calculations, not a silent rewrite of existing reservations. Future reservations are explicit intervals; overlap and capacity checks occur in transactions. Up to three future reservations per student are allowed. A reservation reaching its window is called before walk-ins. Existing physical occupancy cannot be silently ended to create a fictional free place.

Staff can observe zero or more unregistered occupants (bounded by capacity), optionally associate one known resident, and release observed occupancy with an accountable reason. Active online calls/sessions must be resolved separately so an observation cannot silently erase them. Staff can finish/cancel another resident's online entry with a documented exception.

## Duties and points

New tasks begin ASSIGNED, can become IN_PROGRESS, then PENDING_REVIEW. Sending a report awards zero points. The commandant confirms COMPLETED or returns REJECTED with a reason. Rejected and overdue work can be resubmitted. Unfinished application tasks crossing their deadline are detected as OVERDUE and penalized once. An on-time pending submission is protected from review delay. Rejection means work still needs correction and is not an entitlement to timely completion credit.

| Demonstration rule | Initial value |
| --- | ---: |
| On-time mandatory completion | +20 |
| Additional verified duty | +10 |
| Overdue duty | −15 |
| Late mandatory completion | +5 |
| Confirmed violation | −25 |
| Verified community help | +10 |

The community-help duty type uses its own rule and the same commandant approval flow. Additional work and community help share an initial 40 PTS/month limit. Initially each resident may hold one unfinished additional task, must claim on their own floor, and cannot claim an already assigned opportunity. A partial unique index rejects duplicate active additional opportunities with the same floor, type, description and UTC due-date day. Tasks with equal wording on different days remain possible. These measures bound farming without pretending to verify physical work.

Initial historical points use imported completion, overdue and aggregate violation counts once. Historical completed duties are assumed on-time only for this demonstration. Their missing completion times remain null. Source completion percentages are not an independent reward. Historical overdue duties completed now retain `original_status` and `overdue_at`; the new late reward does not erase the old penalty.

Rules are versioned and stored in SQLite. Rewards must be nonnegative and penalties nonpositive. Each ledger transaction captures its applied amount/version and responsible user or system process. Corrections append the opposite amount, reference the original transaction and require a commandant's explanation. A transaction cannot be compensated twice, and ledger rows cannot be updated/deleted.

## Ranking and relocation

Current ranking sorts by: total PTS descending; outstanding overdue duties ascending; confirmed violation count ascending; GPA descending; stable source student ID ascending. It is calculated, not copied into a mutable student rank field. Current PTS distribution and priority charts remain explicitly current even when visit/duty analytics use a historical date range.

Applications move from SUBMITTED to UNDER_REVIEW, REJECTED or WAITLISTED. UNDER_REVIEW can become APPROVED, REJECTED or WAITLISTED; WAITLISTED can return to review or be rejected. APPROVED can become COMPLETED or be rejected with explanation. Review requires commandant or administrator authority and a documented decision. APPROVED and COMPLETED applications consume configured capacity. Approval checks remaining capacity inside a write transaction. No score threshold auto-approves relocation. Sample vacancies and the additional dormitory are explicit demo inventory.

## Analytics

All chart values are derived from filtered stored records. Visit filters use source local dates and zone/floor/type; duties use local due dates and duty/floor/status. Historical duty charts use immutable source outcomes. No visit frequency is converted into occupancy duration or a waiting-time claim. Actual use/wait durations exist only for new recorded sessions with the corresponding timestamps. Quiet-hour suggestions rank hourly visit counts in the 06:00–23:00 use window and remain labelled recommendations.

Workload compares assigned duties per student, including students with zero assignments, population standard deviation and floor means. A coefficient of variation above 0.25 triggers an understandable imbalance explanation. This compares counts, not difficulty or work hours, which the source does not supply.
