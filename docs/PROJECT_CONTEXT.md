# Project Context — Content Hub

> Stable summary of the project. Update this file when a phase is accepted or a
> decision is made.

## What Is Content Hub?

A personal dashboard to monitor social media accounts on **YouTube**,
**Instagram**, and **TikTok**: audience growth, views, measurable goals, and
progress over time. Data is collected through official platform APIs and stored
as a historical record so charts can be built from saved snapshots.

### Core Principles

- Small, independent phases; do not start a phase before the previous one meets
  its acceptance criteria.
- Official APIs only — no scraping-based core.
- Store history (metric snapshots), not just the latest value.
- Important settings live in the database and are editable in the app.
- Never assume all data is available on all platforms; it depends on API,
  scopes, and account type.
- No mock data shown as real data.

## Tech Stack

### Installed (Phases 01–08)

| Technology | Version | Notes |
| --- | --- | --- |
| Next.js | 16.5.3 | App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true` |
| React | 19.3.1 | |
| TypeScript | 5.x | `strict: true`, path alias `@/*` → `src/*` |
| Tailwind CSS | 4.3.3 | CSS-first config in `src/app/globals.css`, `@tailwindcss/turbopack` |
| shadcn/ui | 4.24.1 | `base-nova` style, Base UI primitives, CSS variables, Lucide icons; primitives in `src/components/ui/` patched for RTL logical utilities |
| IBM Plex fonts | via `next/font/google` | IBM Plex Sans Arabic (Arabic UI), IBM Plex Sans (Latin UI), IBM Plex Mono (labels, references) |
| Better Auth | 1.7.32 | Login-only (sign-up disabled), SQLite auth store at `data/auth.db` |
| PostgreSQL + Prisma | Prisma 7.10.1 | `@prisma/adapter-pg` + `pg`; migrations in `prisma/migrations/` |
| Zod | 4.6.7 | Server-side input validation in `src/server/validators/` |
| tsx | see `package.json` | Runs the TypeScript worker (`npm run worker`, Phase 10) |
| Recharts | 3.11.x | Charts on the Analytics page (Phase 08) |
| ESLint | 10.x | Flat config, `eslint-config-next` core-web-vitals + typescript |
| Node.js | ≥ 22.9 | Required by the worker script (developed on Node 24) |

### Planned (not installed yet)

| Technology | Purpose | Phase |
| --- | --- | --- |

> Versions may be adjusted when a phase starts if there is a concrete technical
> reason. Do not add libraries just because they are popular.

## Architecture Decisions (Accepted)

| # | Decision | Rationale |
| --- | --- | --- |
| A1 | **Next.js is the UI and the primary backend.** Server Components, Server Actions, and Route Handlers live in `src/app`. | Single deployable app, fewer moving parts, type-safe end-to-end. |
| A2 | **No separate Express server.** | No requirement justifies a second HTTP server. |
| A3 | **A standalone Node.js worker (`worker/`) handles background jobs** (`npm run worker`, Phase 10). | Scheduled sync must not depend on an incoming HTTP request; it shares the database with Next.js. |
| A4 | **Business logic and data access are separated from UI** in `src/server/` (services, db, validators). | Testable and reusable by both Next.js and the future worker. |
| A5 | **shadcn/ui components are generated into `src/components/ui/` and owned by this repo.** | Full control over styling, no opaque UI dependency. |
| A6 | **Environment variables live in `.env.local`** (git-ignored); `.env.example` documents every key. | No secrets in Git. |
| A7 | **Folder structure:** `src/app`, `src/components/{ui,layout,shared}`, `src/hooks`, `src/i18n`, `src/lib`, `src/server/{db,services,validators}`, `src/types`, `worker/`, `docs/`. | Clear ownership boundaries from the start. |
| A8 | **Locale-prefixed routes** (`/ar/...` default, `/en/...`) with the root layout in `src/app/[locale]/layout.tsx`; `src/proxy.ts` redirects unprefixed paths using the `NEXT_LOCALE` cookie. Strings live in typed dictionaries (`src/i18n/dictionaries/{ar,en}.ts`). | Server-rendered `lang`/`dir`, both locales statically prerendered, no runtime i18n library, works with `cacheComponents`. |
| A9 | **Theme via CSS `light-dark()` tokens + an in-repo `ThemeProvider`** (Light / Dark / System stored in `localStorage` under `theme`). `next-themes` and any inline theme script were removed because the root-layout `<script>` triggers a React 19 dev error when the layout re-renders on client navigation. | One token declaration for both themes, no scripts in the React tree, clean dev console; first paint follows the OS (a saved choice that differs from the OS may show one frame of the OS theme on hard load). |
| A10 | **Authenticated UI mutations use session-checked Server Actions** in `src/server/actions/`, delegating to `src/server/services/` + Zod validators + Prisma. | One Next.js backend; `src/proxy.ts` guards pages, actions guard themselves over POST; services stay reusable by the future worker. |
| A11 | **Every `DateTime` column is `TIMESTAMPTZ(3)` (UTC instants).** Local calendar interpretation uses `AppSettings.timezone` (`Africa/Cairo` default) via `src/lib/dates.ts`. | Removes DB/session timezone ambiguity across app and worker. |
| A12 | **Platform accounts created in the UI are `MANUAL` records**, never marked API-connected, with `lastSyncedAt = null`. | No fake connection or sync status. Since Phase 09, only a completed sign-in marks an account `CONNECTED`. |
| A13 | **Goals are global or platform-specific (D5), with manually entered `currentValue` (D2)**; since Phase 09, Followers goals can follow saved counts instead (A19). | Matches the existing nullable `Goal.platformId` and avoids fabricating progress before real metric data exists. |
| A14 | **Calendar dates are stored as UTC midnight instants** and formatted in UTC (`parseCalendarDate` / `formatCalendarDate` in `src/lib/dates.ts`). | Entered goal dates never shift across app/server timezones. |
| A15 | **Goal state is derived on read; completion is written.** Overdue / not started / progress come from pure rules in `src/lib/goal-tracking.ts`; reaching the target stores `COMPLETED` and one permanent `Achievement` per goal. | Time-based states never go stale, and history survives edits and deletion. |
| A16 | **Counts can be entered by hand for accounts that are not connected**, as dated `MetricSnapshot` rows marked `source: "manual"`; since Phase 08 this includes total views, and wrong manual entries can be deleted. | The overview and Phase 08 charts get real, dated history without pretending a sync happened. |
| A17 | **Charts read saved history only**: the last entry per day, change measured per account, and goal values recorded in `GoalProgressEntry` from Phase 08 on. | Corrections and new accounts never look like growth, and no history is invented. |
| A18 | **YouTube and Instagram connect through OAuth; TikTok stays manual.** Tokens are encrypted in `PlatformConnection`, and providers sit behind one interface in `src/server/integrations/`. | Official APIs only, least permissions; TikTok refuses personal-use apps. |
| A19 | **Followers goals can follow saved counts, chosen per goal**, until completed or paused. | Automatic progress without small dips reopening finished goals. |
| A20 | **One shared sync interval (D8), 6 hours by default, on while the worker runs.** Each sync holds a short lease on its account. | Simple to control; no overlapping or stale results. |
| A21 | **Settings live in `AppSettings` and take effect without a restart; the theme stays per browser (A9).** Synced history can be thinned to one entry per day (D7), never automatically by default. | One place to control the app and the worker, with no surprise deletions. |

## Phase Status

| Phase | Name | Status |
| --- | --- | --- |
| 01 | Project Foundation | Accepted |
| 02 | UI Foundation | Accepted |
| 03 | Database & Backend Architecture | Implemented — awaiting review (baseline used for Phase 04) |
| 04 | Platforms Management | Implemented — awaiting review |
| 05 | Goals Management | Implemented — awaiting review |
| 06 | Goals Tracking System | Implemented — awaiting review |
| 07 | Dashboard Overview | Implemented — awaiting review |
| 08 | Analytics & Charts | Implemented — awaiting review |
| 09 | Social Media API Integration | Implemented — live accounts not verified, awaiting review |
| 10 | Automation & Sync Engine | Implemented — live accounts not verified, awaiting review |
| 11 | Settings & Preferences | Implemented — awaiting review |
| 12 | Testing & Finalization | Not started |

Per-phase task checklists live in `docs/phases/PHASE_XX.md`.

## Decisions Resolved from Roadmap §7

| # | Question | Decision | Phase |
| --- | --- | --- | --- |
| D1 | Dark only, light only, or both? | Both, plus System: Light / Dark / System switcher in the header | 02 |
| — | Interface language | Arabic **RTL** by default, with an English (LTR) toggle in the header | 02 |

## Open Decisions (from Roadmap §7)

These are intentionally unresolved. Do not invent an answer; resolve them when
the related phase starts or earlier if the user decides.

| # | Question | Needed by |
| --- | --- | --- |
| D3 | Scope limited to Goals + Analytics, or content management too? | Phase 04/05 |
| D4 | Local only or online deployment? | Phase 03 (DB hosting) / Phase 12 |

## Decisions Resolved in Phase 05

| # | Question | Decision |
| --- | --- | --- |
| D2 | Manual tracking, automatic tracking, or both? | Manual `currentValue` entry for now (Phase 05); since Phase 09, Followers goals can follow the saved counts, chosen per goal. |
| D6 | Which exact metrics are required per platform? | Followers, total views where offered, and post counts; see the table in `docs/phases/PHASE_09.md`. |
| D5 | Is every goal tied to one platform, or can it be global? | Both global and per-platform goals. |

### Working Defaults Used Until Decided

These are placeholders for engineering only, not product decisions:

- None at the moment.

## Current State

- App shell (Phase 02) is in place: dark navy sidebar (icon-collapsible on
  desktop, sheet on mobile, right side in Arabic / left in English), sticky
  header with section label, language switch, and Light / Dark / System theme
  menu, on a dot-grid workspace.
- Login-only Better Auth flow: public sign-up disabled, owner account created
  via `npm run auth:create-user`, `src/proxy.ts` redirects unauthenticated page
  requests to `/{locale}/login`.
- PostgreSQL + Prisma baseline (Phase 03): 11 entities, 7 migrations,
  `@prisma/adapter-pg` singleton, Zod validators, `ActionResult` error mapping,
  and UTC `TIMESTAMPTZ(3)` timestamps.
- Platforms Management (Phase 04): `/ar/platforms` and `/en/platforms` plus
  `/{locale}/platforms/{youtube,instagram,tiktok}` detail pages. Create, edit,
  pause/resume, and delete (with confirmation) for real social accounts;
  duplicate handle/URL prevention; honest `MANUAL` / "Never synced" status.
- Goals Management (Phase 05): `/ar/goals` and `/en/goals` with create, edit,
  delete (with confirmation), manual `currentValue`, global or per-platform
  scope, and platform/status/category filters. Statuses and dates are validated
  on the server.
- Goals Tracking (Phase 06): progress, day counts, derived states, quick value
  updates, milestones, automatic completion, and one achievement per goal.
- Dashboard Overview (Phase 07): `/ar` and `/en` summarize audience, goals,
  deadlines, and achievements with a platform filter; follower counts are entered
  on the Platforms page.
- Analytics & Charts (Phase 08): `/ar/analytics` and `/en/analytics` chart
  audience, total views, and goal progress with period and platform filters.
- API Integration (Phase 09): connect, sync, and disconnect YouTube and Instagram
  accounts; needs the owner's keys (`docs/PLATFORM_SETUP.md`).
- Sync Engine (Phase 10): `npm run worker` syncs connected accounts when due, with
  retries, rate-limit pauses, and a history per account.
- Settings (Phase 11): automatic sync, accounts, dashboard defaults, timezone, date
  format, thinning of old entries, and CSV/JSON export. No mock data is shown.
- `AGENTS.md` is generated by Next.js 16.5 and reminds agents to read
  `node_modules/next/dist/docs/` before writing Next.js code.

## Documentation Map

- `README.md` — setup, scripts, routes, structure, conventions.
- `docs/architecture/SYSTEM_DESIGN.md` — system overview, frontend shell,
  routing/theme design, and data flow.
- `docs/phases/PHASE_01.md` — Phase 01 checklist and verification record.
- `docs/phases/PHASE_02.md` — Phase 02 checklist, decisions, and verification.
- `docs/phases/PHASE_03.md` — Phase 03 database/backend checklist and verification.
- `docs/phases/PHASE_04.md` — Phase 04 platforms management checklist and verification.
- `docs/phases/PHASE_05.md` — Phase 05 goals management checklist, decisions, and verification.
- `docs/phases/PHASE_06.md` — Phase 06 goals tracking decisions, rules, and verification.
- `docs/phases/PHASE_07.md` — Phase 07 overview decisions, widget rules, and verification.
- `docs/phases/PHASE_08.md` — Phase 08 chart decisions, history rules, and verification.
- `docs/PLATFORM_SETUP.md` — how the owner sets up YouTube and Instagram access.
- `docs/phases/PHASE_09.md` — Phase 09 API decisions, metrics, and verification.
- `docs/phases/PHASE_10.md` — Phase 10 schedule, retry, and overlap rules, and verification.
- `docs/phases/PHASE_11.md` — Phase 11 settings, their effects, and verification.
- `Content_Hub_Development_Roadmap (1).md` — original roadmap (source of truth).
