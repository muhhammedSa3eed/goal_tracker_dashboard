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

### Installed (Phase 01)

| Technology | Version | Notes |
| --- | --- | --- |
| Next.js | 16.5.3 | App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true` |
| React | 19.3.1 | |
| TypeScript | 5.x | `strict: true`, path alias `@/*` → `src/*` |
| Tailwind CSS | 4.3.3 | CSS-first config in `src/app/globals.css`, `@tailwindcss/turbopack` |
| shadcn/ui | 4.24.1 | `base-nova` style, Base UI primitives, `neutral` base color, CSS variables, Lucide icons |
| ESLint | 10.x | Flat config, `eslint-config-next` core-web-vitals + typescript |
| Node.js | ≥ 20.9 | Required by Next.js 16 (developed on Node 24) |

### Planned (not installed yet)

| Technology | Purpose | Phase |
| --- | --- | --- |
| PostgreSQL | Database | 03 |
| Prisma ORM | Database access and migrations | 03 |
| Zod | Server-side input validation | 03 |
| React Hook Form | Form management | 05 |
| Recharts | Charts | 08 |
| Node.js worker | Scheduled sync jobs | 10 |

> Versions may be adjusted when a phase starts if there is a concrete technical
> reason. Do not add libraries just because they are popular.

## Architecture Decisions (Accepted)

| # | Decision | Rationale |
| --- | --- | --- |
| A1 | **Next.js is the UI and the primary backend.** Server Components, Server Actions, and Route Handlers live in `src/app`. | Single deployable app, fewer moving parts, type-safe end-to-end. |
| A2 | **No separate Express server.** | No requirement justifies a second HTTP server. |
| A3 | **A standalone Node.js worker (`worker/`) handles background jobs** when automation is implemented (Phase 10). | Scheduled sync must not depend on an incoming HTTP request; it shares the database with Next.js. |
| A4 | **Business logic and data access are separated from UI** in `src/server/` (services, db, validators). | Testable and reusable by both Next.js and the future worker. |
| A5 | **shadcn/ui components are generated into `src/components/ui/` and owned by this repo.** | Full control over styling, no opaque UI dependency. |
| A6 | **Environment variables live in `.env.local`** (git-ignored); `.env.example` documents every key. | No secrets in Git. |
| A7 | **Folder structure:** `src/app`, `src/components/{ui,layout,shared}`, `src/hooks`, `src/lib`, `src/server/{db,services,validators}`, `src/types`, `worker/`, `docs/`. | Clear ownership boundaries from the start. |

## Phase Status

| Phase | Name | Status |
| --- | --- | --- |
| 01 | Project Foundation | Implemented — awaiting review |
| 02 | UI Foundation | Not started |
| 03 | Database & Backend Architecture | Not started |
| 04 | Platforms Management | Not started |
| 05 | Goals Management | Not started |
| 06 | Goals Tracking System | Not started |
| 07 | Dashboard Overview | Not started |
| 08 | Analytics & Charts | Not started |
| 09 | Social Media API Integration | Not started |
| 10 | Automation & Sync Engine | Not started |
| 11 | Settings & Preferences | Not started |
| 12 | Testing & Finalization | Not started |

Per-phase task checklists live in `docs/phases/PHASE_XX.md`.

## Open Decisions (from Roadmap §7)

These are intentionally unresolved. Do not invent an answer; resolve them when
the related phase starts or earlier if the user decides.

| # | Question | Needed by |
| --- | --- | --- |
| D1 | Dark only, light only, or both? | Phase 02 (theme structure) |
| D2 | Manual tracking, automatic tracking, or both? | Phase 05/06 (goal `currentValue` source) |
| D3 | Scope limited to Goals + Analytics, or content management too? | Phase 04/05 |
| D4 | Local only or online deployment? | Phase 03 (DB hosting) / Phase 12 |
| D5 | Is every goal tied to one platform, or can it be global? | Phase 05 (Goal schema) |
| D6 | Which exact metrics are required per platform? | Phase 08/09 |
| D7 | How long are metric snapshots retained? | Phase 11 (retention setting) |
| D8 | Is sync interval global or per account/platform? | Phase 10/11 |

### Working Defaults Used Until Decided

These are placeholders for engineering only, not product decisions:

- **Theme (D1):** shadcn's default light + dark CSS variables exist in
  `globals.css`, but no theme switcher or preference is implemented in Phase 01.
- **Goal scope (D5):** the database schema is not designed yet.

## Current State

- Home page (`/`) is a static "foundation ready" placeholder using design tokens.
- No database, no API routes, no platform integration, no mock data.
- `AGENTS.md` is generated by Next.js 16.5 and reminds agents to read
  `node_modules/next/dist/docs/` before writing Next.js code.

## Documentation Map

- `README.md` — setup, scripts, structure, conventions.
- `docs/architecture/SYSTEM_DESIGN.md` — system overview and data flow.
- `docs/phases/PHASE_01.md` — Phase 01 checklist and verification record.
- `Content_Hub_Development_Roadmap (1).md` — original roadmap (source of truth).
