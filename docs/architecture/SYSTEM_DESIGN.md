# System Design — Content Hub

> This document grows with the project. It currently records the architecture
> decided in Phase 01 and the intended shape of the system. Components marked
> **planned** do not exist yet.

## 1. High-Level Architecture

```text
                 ┌───────────────────────────────────────────────┐
                 │                  Browser                      │
                 │   React UI rendered by Next.js App Router     │
                 └───────────────────────┬───────────────────────┘
                                         │ HTTPS
                                         ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ Next.js 16 application (src/)                                             │
│                                                                           │
│  app/            Pages, layouts, route handlers, Server Actions           │
│    │                                                                      │
│    ▼                                                                      │
│  server/services  Business logic (goals, metrics, sync, settings)         │
│    │                                                                      │
│    ▼                                                                      │
│  server/validators  Zod input validation                                  │
│    │                                                                      │
│    ▼                                                                      │
│  server/db        Prisma client + data access                             │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │ SQL
                                ▼
                     ┌─────────────────────┐
                     │   PostgreSQL        │  (planned — Phase 03)
                     └─────────▲───────────┘
                               │ SQL
┌──────────────────────────────┴────────────────────────────────────────────┐
│ Node.js worker (worker/)  — planned, Phase 10                             │
│ Scheduler → due accounts (nextSyncAt) → platform sync → snapshots/logs    │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │ HTTPS (official APIs only)
                               ▼
        YouTube Data API · Instagram Graph API · TikTok API
```

**Decisions**

- One Next.js application serves both UI and backend. **No Express server.**
- Long-running or scheduled work runs in a separate Node.js worker that talks to
  the same PostgreSQL database. It does not handle user HTTP requests.
- Business logic is shared by putting it in `src/server/services/` with no
  dependency on Next.js request objects, so the worker can reuse it.
- External platform calls go only through dedicated integration modules added in
  Phase 09; tokens are never exposed to the client or written to logs.

## 2. Folder Responsibilities

| Path | Responsibility |
| --- | --- |
| `src/app/` | Routing, layouts, pages, loading/error/not-found UI, Route Handlers, Server Actions |
| `src/components/ui/` | shadcn/ui primitives (source-owned) |
| `src/components/layout/` | App shell: sidebar, header, navigation (Phase 02) |
| `src/components/shared/` | Reusable composite components: stat cards, tables, state views |
| `src/hooks/` | Client hooks |
| `src/lib/` | Pure helpers: `cn`, formatting, date utilities |
| `src/server/db/` | Prisma client singleton and data access functions (Phase 03) |
| `src/server/services/` | Business rules, independent of UI and HTTP |
| `src/server/validators/` | Zod schemas shared by forms, actions, and routes (Phase 03) |
| `src/types/` | Shared TypeScript types |
| `worker/` | Standalone Node.js scheduler/sync process (Phase 10) |
| `docs/` | Project context, architecture, phase tracking |

## 3. Data Flow (planned)

1. **Requests:** UI → Server Action or Route Handler → validate input (Zod) →
   service → Prisma → PostgreSQL.
2. **Sync:** worker scheduler wakes on a fixed short interval, reads sync
   settings from the database, selects only accounts whose `nextSyncAt` is due,
   calls the platform integration, and appends a new `MetricSnapshot` plus a
   `SyncLog` entry.
3. **History:** snapshots are append-only; a newer measurement never overwrites
   older ones, and a failed sync never deletes the last successful data.
4. **Rendering:** pages read aggregated data through services; charts and goal
   progress are derived from stored snapshots and goal records.

## 4. Error Handling & Validation Principles

- Validate all external input on the server with Zod (Phase 03).
- Services raise typed/domain errors; Route Handlers and Server Actions map them
  to safe client responses.
- Error messages and logs must not contain secrets, tokens, or raw database
  connection details.
- Platform failures must be isolated per account so one failing platform does
  not block the others.

## 5. Date & Time Handling (to be finalized in Phase 03)

- Store instants in UTC (`timestamptz` / `DateTime`).
- Goal start dates and deadlines are calendar dates; interpret them in the
  app's configured timezone (Settings, Phase 11).
- Consistent handling will be documented in detail once the schema is approved.

## 6. Database Schema

Not designed yet — Phase 03. The roadmap lists initial candidate entities
(`Platform`, `SocialAccount`, `Goal`, `Milestone`, `MetricSnapshot`,
`Achievement`, `SyncLog`, `AppSettings`/`SyncSettings`) for review before any
migration is written.
