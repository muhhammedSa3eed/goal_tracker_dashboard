# System Design — Content Hub

> This document grows with the project. It records the architecture decided in
> Phases 01–02 and the intended shape of the system. Components marked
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
| `src/app/[locale]/` | Root layout (`<html lang dir>`), locale layout shell, error/not-found boundaries; `(app)/` holds the five placeholder pages and their loading skeleton |
| `src/proxy.ts` | Next 16 request proxy: redirects unprefixed paths to `/<locale>` (Phase 02) |
| `src/i18n/` | Locale config (`ar`, `en`, direction), typed dictionaries, server-side dictionary loader |
| `src/components/ui/` | shadcn/ui primitives (source-owned), RTL-ready |
| `src/components/layout/` | App shell: sidebar, header, page header, language/theme switchers, theme provider (Phase 02) |
| `src/components/shared/` | Reusable composite components: `SignalMark`, `PlaceholderPage`, `PlaceholderState` (more in later phases) |
| `src/hooks/` | Client hooks: `use-mobile`, `use-mounted` |
| `src/lib/` | Pure helpers: `cn`, theme constants (`theme.ts`), formatting, date utilities |
| `src/server/db/` | Prisma client singleton and data access functions (Phase 03) |
| `src/server/services/` | Business rules, independent of UI and HTTP |
| `src/server/validators/` | Zod schemas shared by forms, actions, and routes (Phase 03) |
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
- `--chart-1..5` are defined for Phase 08; no charts exist yet.

### States & Conventions

- Loading: `src/app/[locale]/(app)/loading.tsx` skeleton (client, localized
  status label).
- Error: `src/app/[locale]/error.tsx` — localized alert, `retry()`, optional
  digest only; raw messages are never shown.
- Not found: `[locale]/not-found.tsx` plus the `[...notFound]` catch-all that
  calls `notFound()` with `instant = false`, returning real HTTP 404 responses
  with the localized UI inside the shell.
- Placeholders: every current route renders `PlaceholderPage` with a phase
  badge and no fake data.
- RTL: shadcn primitives were patched to logical utilities (`ps/pe/ms/me`,
  `start/end`, `border-s`, `rtl:rotate-180`); `SidebarProvider` takes `dir`,
  the sidebar side and trigger icon follow it, and tooltips open on the correct
  side.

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
