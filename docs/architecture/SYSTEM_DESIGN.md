# System Design — Content Hub

> This document grows with the project. It records the architecture decided in
> Phases 01–05 and the intended shape of the system. Components marked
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
                     │   PostgreSQL        │  (Phase 03)
                     └─────────▲───────────┘
                               │ SQL
┌──────────────────────────────┴────────────────────────────────────────────┐
│ Node.js worker (worker/)  — npm run worker                                │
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
| `src/app/[locale]/` | Root layout (`<html lang dir>`), error/not-found boundaries, login; `(app)/` holds the authenticated pages (overview, `platforms/` + `[slug]/`, `goals/`, `analytics/` `settings/`) and their loading skeleton |
| `src/proxy.ts` | Next 16 request proxy: locale redirects + Better Auth session guard for localized pages (Phases 02, auth, 04) |
| `src/i18n/` | Locale config (`ar`, `en`, direction), typed dictionaries, server-side dictionary loader |
| `src/components/ui/` | shadcn/ui primitives (source-owned), RTL-ready |
| `src/components/layout/` | App shell: sidebar, header, page header, language/theme switchers, theme provider (Phase 02) |
| `src/components/shared/` | Reusable composite components: `SignalMark`, `FilterLinks` |
| `src/components/platforms/` | Platforms UI: manager (client), streamed data region + skeleton (server) (Phase 04) |
| `src/components/goals/` | Goals UI: manager + client-side filters, streamed data region + skeleton (server) (Phase 05) |
| `src/components/overview/` | Overview UI: streamed, server-rendered data region + skeleton (Phase 07) |
| `src/components/analytics/` | Analytics UI: server data region, Recharts client charts, number tables (Phase 08) |
| `src/components/settings/` | Settings UI: server data region + one form per section (Phase 11) |
| `src/hooks/` | Client hooks: `use-mobile`, `use-mounted` |
| `src/lib/` | Pure helpers: `cn`, theme constants (`theme.ts`), date utilities (`dates.ts`), `prisma.ts` re-export, `errors.ts` (`AppError`, `ActionResult`), `validations/common.ts` |
| `src/server/actions/` | Session-checked Server Actions (`session.ts` guard; `social-accounts.ts`, `goals.ts`) |
| `src/server/integrations/` | YouTube and Instagram API clients behind one provider interface (Phase 09) |
| `src/server/security/` | Encryption of stored tokens and of the sign-in cookie (Phase 09) |
| `src/server/db/` | Prisma 7 client singleton (`PrismaPg` adapter) and data access (Phase 03) |
| `src/server/services/` | Business rules, independent of UI and HTTP (Phase 03–05) |
| `src/server/validators/` | Zod schemas shared by forms, actions, and routes (Phase 03–05) |
| `src/types/` | Shared TypeScript types |
| `worker/` | Standalone Node.js scheduler/sync process (Phase 10) |
| `docs/` | Project context, architecture, phase tracking |

## 2.1 Frontend Foundation (Phase 02)

### Routing & Locales

- Every page lives under `/[locale]/...`; `generateStaticParams` prerenders
  `ar` and `en`, and the proxy redirects `/` (and other unprefixed paths) to
  the `NEXT_LOCALE` cookie or `ar`.
- `src/app/[locale]/layout.tsx` is the root layout: it sets `<html lang dir>`
  (`rtl` for `ar`, `ltr` for `en`), loads the IBM Plex fonts as CSS variables,
  and wraps children in `ThemeProvider` → `TooltipProvider` →
  `SidebarProvider` → `AppSidebar` + `SidebarInset` (`<main>` with `AppHeader`).
- Strings are plain typed dictionaries (`src/i18n/dictionaries/{en,ar}.ts`,
  `Dictionary` derived from English). Server components read them via
  `getDictionary(locale)`; client components receive the needed slice as props.
  No i18n runtime dependency.
- `LanguageSwitcher` swaps the first path segment, stores `NEXT_LOCALE` (one
  year, `SameSite=Lax`, `path=/`), and calls `router.push`; page state such as
  the current section is preserved.

### Theming & Tokens

- "Signal Room" palette: cool paper light, ink-navy dark, ultramarine primary,
  amber `--signal` accent; the sidebar stays dark navy in both themes.
- Each token is declared once as `light-dark(light, dark)`; `:root` uses
  `color-scheme: light dark`, and `.light` / `.dark` on `<html>` pin the scheme.
  `ThemeProvider` resolves `light | dark | system` from `localStorage` (key
  `theme`, default `system`), follows OS changes live, applies the class in a
  layout effect, and syncs across tabs. No inline script is rendered (React 19
  dev flags `<script>` in the root layout); first paint follows the OS.
- `--chart-1..3` are the fixed YouTube / Instagram / TikTok chart colors;
  `--chart-4..5` are unused.

### States & Conventions

- Loading: `src/app/[locale]/(app)/loading.tsx` skeleton (client, localized
  status label).
- Error: `src/app/[locale]/error.tsx` — localized alert, `retry()`, optional
  digest only; raw messages are never shown.
- Not found: `[locale]/not-found.tsx` plus the `[...notFound]` catch-all that
  calls `notFound()` with `instant = false`, returning real HTTP 404 responses
  with the localized UI inside the shell.
- Every page renders real PostgreSQL data behind `<Suspense>` boundaries; there
  are no placeholders left.
- RTL: shadcn primitives were patched to logical utilities (`ps/pe/ms/me`,
  `start/end`, `border-s`, `rtl:rotate-180`); `SidebarProvider` takes `dir`,
  the sidebar side and trigger icon follow it, and tooltips open on the correct
  side.

## 3. Data Flow

1. **Reads:** page shell (static/cached) → `<Suspense>` → `connection()` +
   service → Prisma → PostgreSQL → serialized props to client UI.
2. **Writes:** client UI → Server Action (`requireSession()` →
   `auth.api.getSession`) → Zod validation → service (business rules, duplicate
   checks, date/status rules) → Prisma → PostgreSQL → `revalidatePath` +
   `router.refresh()`.
   Goal filters (platform / status / category) run client-side over the loaded
   goal list, so changing a filter needs no DB round-trip.
3. **Sync:** "Sync now" and connecting an account call the official API through
   `src/server/services/connections.ts` and append `MetricSnapshot` + `SyncLog`
   rows (Phase 09). The worker reads `AppSettings` and runs the same service
   for due accounts (Phase 10), one sync at a time per account.
4. **History:** synced snapshots are append-only (only hand-entered ones can be
   deleted, by the owner); a newer measurement never overwrites
   older ones, and a failed sync never deletes the last successful data.
5. **Rendering (Phases 07–08):** pages read aggregated data through
   services; charts and goal progress derive from stored snapshots and goals.

## 4. Error Handling & Validation Principles

- Validate all external input on the server with Zod (`src/server/validators/`).
- Services raise `AppError`; `toActionError()` maps domain errors, Zod errors,
  and Prisma `P2002`/`P2025` to a safe `ActionResult<T>` for the client.
- Prisma's own query/error logger is disabled; server logs record only the
  error class name, never SQL, connection strings, tokens, or stack traces.
- Platform failures must be isolated per account so one failing platform does
  not block the others (when API sync is implemented).

## 5. Date & Time Handling (Phase 03, refined in Phase 05)

- All `DateTime` columns are `TIMESTAMPTZ(3)` UTC instants. Every Prisma
  connection must set the session timezone to UTC (`src/server/db/prisma.ts`),
  because `@prisma/adapter-pg` drops the offset; the worker shares that client.
- `src/lib/dates.ts` provides `toUtcDate`, `formatInTimezone` (default
  `Africa/Cairo`), `isValidDateRange`, `parseCalendarDate`, and
  `formatCalendarDate`.
- Instants such as `completedAt` and `lastSyncedAt` are displayed via
  `formatInTimezone` in the configured app timezone (`Africa/Cairo` default,
  editable in Phase 11).
- Goal `startDate` and `deadline` are **calendar dates**: parsed from
  `YYYY-MM-DD` to UTC midnight and formatted back in UTC, so the entered date
  never shifts across app/server timezones. Date-range validation compares
  these UTC midnights.
- Display labels are formatted on the server before passing to client
  components to avoid locale/timezone hydration mismatches.

## 6. Database Schema (Phase 03)

Migrations: `prisma/migrations/20261230080657_init` (enums, tables, indexes,
foreign keys), `20261230100000_utc_timestamps` (all `DateTime` columns →
`TIMESTAMPTZ(3)`), `20261231120000_goal_tracking` (achievement duration and
uniqueness), `20261231180000_goal_history` (goal value history),
`20261231210000_platform_connections` (encrypted tokens, automatic goals),
`20270101090000_sync_engine` (sync schedule, lease, worker status), and
`20270101120000_settings` (remaining settings).

| Entity | Key fields & constraints |
| --- | --- |
| `Platform` | unique `slug`; fixed three rows (`youtube`, `instagram`, `tiktok`) ensured idempotently; `onDelete: Restrict` from accounts |
| `SocialAccount` | `platformId` FK, `displayName`, `handle`, `url`, `externalAccountId?`, `connectionStatus` (`DISCONNECTED` default, `MANUAL` for UI-created accounts), `isActive`, `lastSyncedAt?`; unique `[platformId, handle]` |
| `Goal` | nullable `platformId` (`SetNull`), `category`, `targetValue`, `currentValue`, `unit`, `startDate`, `deadline`, `status`, `completedAt?` |
| `Milestone` | `goalId` FK (`Cascade`), `title`, `targetValue`, `isReached`, `reachedAt?` |
| `GoalProgressEntry` | `goalId` FK (`Cascade`), `value`, `targetValue`, `recordedAt`; index `[goalId, recordedAt]` |
| `MetricSnapshot` | `socialAccountId` FK (`Cascade`), `recordedAt`, nullable `followers`, `views`, `postsCount`, `engagementRate`, `rawPayload`; index `[socialAccountId, recordedAt]` |
| `Achievement` | nullable `platformId`/`goalId` (`SetNull`), unique `goalId`, `title`, `description?`, `unlockedAt`, `durationDays?` |
| `PlatformConnection` | unique `socialAccountId` FK (`Cascade`), encrypted `accessToken` and `refreshToken?`, issue and expiry times, `nextSyncAt`, `failedAttempts`, sync lease |
| `WorkerStatus` | singleton `id = "default"`, `lastSeenAt` |
| `SyncLog` | `socialAccountId` FK (`Cascade`), `status`, `trigger`, `message?`, `startedAt`, `finishedAt?` |
| `AppSettings` | singleton `id = "default"`, `timezone`, `autoSyncEnabled`, `syncIntervalMinutes`, `syncPlatforms`, retry options, default platform and period, `dateFormat`, `thinAfterDays?` |

Phase 04 duplicate rules: one account per `(platform, normalized handle)` and
per `(platform, normalized URL)`. Handles are lowercased with leading `@`
removed; URLs are compared case-insensitively on host/path with trailing
slashes removed.

Phase 05 goal rules: `platformId` is `null` for global goals or a platform FK
for scoped goals; `targetValue > 0`, `currentValue >= 0` (manually entered),
`0–100` for `ENGAGEMENT` percentages, `startDate <= deadline`; `completedAt` is
set/cleared with the `COMPLETED` status.

Phase 06 tracking rules live in `src/lib/goal-tracking.ts` and are listed in
`docs/phases/PHASE_06.md`. `MISSED` is never written; overdue is derived.
