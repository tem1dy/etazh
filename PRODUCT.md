# Этаж
<!-- impeccable:product-schema 1 -->

## Platform
web

## Stack
User-specified React, TypeScript, Vite, Tailwind, Motion, Lucide, Recharts; Node 24, Express, node:sqlite, REST and cookie sessions. Local Windows application.

## Users
SSTU dormitory residents, floor representatives, commandant and administrators. Residents use kitchens and showers daily and complete assigned duties. Staff verify completion and review relocation.

## Product Purpose
Make shared facilities, responsibility points, duties and relocation decisions transparent and manageable.

## Capabilities and Constraints
FIFO queues never use PTS priority. Commandants and assigned-floor representatives approve other residents’ duties; self-approval is forbidden. Historical visits are event counts, never occupancy. SQLite is the sole database. One shared application with backend role permissions.

## Brand Commitments
Russian interface, English technical documentation. Этаж. User-specified warm white, charcoal and muted gold palette, Golos Text. Restrained university workspace, compact navigation, a concise public landing page with an explicit illustrative product preview, and no stock imagery.

## Evidence on Hand
User supplied data/source/01-smart-dorm: README and three unchanged CSVs. 72 students, 776 visits, 521 duties (403 completed, 118 overdue), November 2–29 2026, local Saratov time. No student names, passwords or completion timestamps.

## Product Principles
Preserve provenance. Explain scores. Require human verification. Keep basic facilities fair. Distinguish history, current operations and estimates.

## Accessibility & Inclusion
Keyboard operation, visible focus, Cyrillic font, reduced motion and responsive layouts required by brief.

## Redesign commitments
The user explicitly requested progressive disclosure, fewer cards and labels, restroom availability with a private urgent-help flow, floor/weekday attendance filters, and total versus daily-average aggregation. Existing credentials, cookie identity and SQLite path remain compatible. Restroom records are application configuration and new usage only; there are no imported restroom visits.
