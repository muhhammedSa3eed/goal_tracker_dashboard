# Phase 03 — Database & Backend Architecture

**Status:** Implemented — awaiting review (baseline accepted for building Phase 04)
**Goal:** Set up PostgreSQL + Prisma and a clear, safe backend foundation.

## Scope & Tasks

- [x] PostgreSQL setup and connection.
  - `DATABASE_URL` in `.env.local` (documented in `.env.example`).
  - Prisma 7 requires a driver adapter: `@prisma/adapter-pg` + `pg` (with
    `@types/pg`). `src/server/db/prisma.ts` creates a `PrismaPg` adapter and a
    singleton `PrismaClient`; `src/lib/prisma.ts` re-exports it.
  - `prisma.config.ts` loads `.env.local` for the Prisma CLI.
- [x] Reviewed and approved database schema before migrations.
  - Eight entities: `Platform`, `SocialAccount`, `Goal`, `Milestone`,
    `MetricSnapshot`, `Achievement`, `SyncLog`, `AppSettings`.
  - Every `DateTime` column is `TIMESTAMPTZ(3)` storing a UTC instant;
    `AppSettings.timezone` defaults to `Africa/Cairo` for calendar semantics.
  - `SocialAccount` is unique on `[platformId, handle]`, with
    `connectionStatus` defaulting to `DISCONNECTED` (never `CONNECTED` without
    an official API connection).
  - Append-only `MetricSnapshot` and `SyncLog` records with cascading deletes on
    account removal; `Platform` deletion is restricted while accounts exist.
- [x] Migrations.
  - `20261230080657_init` — enums, tables, indexes, and foreign keys.
  - `20261230100000_utc_timestamps` — converts all `DateTime` columns to
    `TIMESTAMPTZ(3)`.
  - Scripts: `npm run db:migrate` (`prisma migrate deploy`),
    `npm run db:dev` (`prisma migrate dev`), `npm run db:generate`.
- [x] Clear data-access layer.
  - `src/server/db/prisma.ts` (client), `src/server/services/` (business rules,
    no Next.js request imports so `worker/` can reuse them),
    `src/server/validators/` (Zod schemas), `src/server/actions/` (Server Actions).
- [x] Backend style: Next.js Server Actions for authenticated UI mutations;
  Route Handlers remain available for future webhooks/OAuth callbacks
  (`/api/auth/[...all]` currently serves Better Auth). Every Server Action
  validates the Better Auth session on the server, in addition to `src/proxy.ts`.
- [x] Zod validation for all external input (`src/server/validators/`),
  including handle normalization and http(s) URL checks.
- [x] Unified error handling: `AppError`, `ActionResult<T>`, `toActionError()`
  in `src/lib/errors.ts`; Prisma's own query/error logger is disabled so SQL,
  file paths, and connection details never reach logs, and `toActionError` logs
  only the error type. Client-facing messages are generic/localized.
- [x] Date & timezone rules in `src/lib/dates.ts`: UTC instants in the DB,
  `toUtcDate`, `formatInTimezone(date, locale, timeZone)`, `isValidDateRange`.
  Displayed dates use `Africa/Cairo` by default until Settings (Phase 11) makes
  the timezone configurable.

## Acceptance Criteria

- [x] Database connection works from both the Prisma CLI and the Next.js runtime.
- [x] Migrations apply cleanly to a brand-new PostgreSQL database.
- [x] Relationships and constraints are documented (schema + this note).
- [x] All input is validated on the server with Zod.
- [x] No sensitive data is exposed in error messages or logs.

## Verification Record

| Check | Command / Method | Result |
| --- | --- | --- |
| Prisma client generation | `npm run db:generate` | Pass (Prisma 7.10.1) |
| Migration status | `npx prisma migrate status` | "Database schema is up to date!" (2 migrations) |
| Fresh database migration | Created temporary DB → `prisma migrate deploy` → dropped temp DB | Pass; both migrations applied in order |
| Runtime DB connectivity | `PrismaPg` + `PrismaClient` `SELECT 1` and `platform.findMany()` from `G:\Dashboard` | Pass |
| App runtime query + CRUD | E2E against `next dev` (login → `/ar/platforms` → create/edit/toggle/delete account) | Pass; real rows in PostgreSQL |
| Input validation | Duplicate handle/URL, malformed handle, invalid URL checks | Pass; server rejects with `CONFLICT` / `VALIDATION_ERROR` |
| Type check / lint / build | `npm run typecheck`, `npm run lint`, `npm run build` | Pass, no warnings |

## Decisions Made in This Phase

1. **Prisma 7 with `@prisma/adapter-pg`.** Prisma 7 requires a driver adapter
   for a `PrismaClient` instance; `new PrismaClient()` without `adapter` throws
   at runtime. The adapter is created once per process and reused outside
   production via `globalThis`.
2. **All timestamps are `timestamptz(3)` UTC instants.** Postgres
   `TIMESTAMP(3)` (Prisma's default) has no timezone; using `TIMESTAMPTZ(3)`
   removes ambiguity when the worker, app, and DB run in different zones.
3. **Server Actions guard sessions themselves.** `src/proxy.ts` protects page
   navigations, but Server Actions are POST endpoints and must independently
   call `auth.api.getSession`.
4. **No Prisma query/error logging.** Prisma can print the full invocation,
   including SQL and paths; errors are mapped through `toActionError` and only
   the error class name is logged server-side.
5. **Duplicate rule (Phase 04 foundation).** `(platformId, handle)` is unique in
   the database; handles are normalized (leading `@` removed, lowercased) before
   writing, and profile URLs are compared case-insensitively on host and path.

## Notes / Open Items

- Auth still uses a local SQLite store (`data/auth.db`) for the login account
  and sessions; moving auth tables to PostgreSQL is not part of Phase 03.
- Open product decisions D2–D8 in `docs/PROJECT_CONTEXT.md` remain unresolved.
- `Goal.platformId` is nullable (working default for D5: goals may later be
  global or platform-specific); no goal UI exists until Phase 05.
