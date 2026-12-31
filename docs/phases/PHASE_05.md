# Phase 05 — Goals Management

**Status:** Implemented — awaiting review
**Goal:** Create and manage measurable content-growth goals.

## Resolved Roadmap Decisions

| # | Decision (confirmed with owner) | Implementation |
| --- | --- | --- |
| D5 | **Both global and per-platform goals** | `Goal.platformId` is nullable; the form's Scope selector offers "Global (all platforms)" plus YouTube / Instagram / TikTok. Filters include both a "Global" option and each platform. |
| D2 | **Manual `currentValue` entry for now** | `currentValue` is user-entered (default `0`) and labeled "Current (manual)" / «الحالي (يدويًا)». Automatic updates from metric snapshots are deferred to Phase 06 (once real snapshots exist). |

## Scope & Tasks

- [x] Goals page (`/ar/goals`, `/en/goals`) reading real rows from PostgreSQL; no
  mock or sample goals.
- [x] Goal Form (create & edit): title, scope (global or one platform),
  category, target value, current value (manual), start date, deadline, status.
- [x] Goal list with title, category/scope/status badges, target vs. current
  (manual), start/deadline dates, and `completedAt` when completed.
- [x] Edit an existing goal; platform/scope can be changed.
- [x] Delete a goal after an explicit confirmation dialog (cascades to
  `Milestone` rows, sets `Achievement.goalId` to `null`).
- [x] Filters by platform (including Global), status, and category, plus a
  "Clear filters" action and honest no-matching-goals state.
- [x] Server-side Zod validation, session-checked Server Actions, localized
  field/form error messages (raw Zod messages are never sent to the client).

## Validation Rules

- `title`: trimmed, 1–120 characters.
- `platformSlug`: one of `youtube` / `instagram` / `tiktok`, or `null` (global).
- `category`: `FOLLOWERS`, `VIEWS`, `POSTS`, `ENGAGEMENT`, `REVENUE`, `CUSTOM`.
- `targetValue`: finite number `> 0` (max `1e12`).
- `currentValue`: finite number `>= 0` (max `1e12`), default `0`; may exceed
  `targetValue` (goals can be surpassed).
- `ENGAGEMENT`: both `targetValue` and `currentValue` must be `<= 100`
  (percentage); `unit` is stored as `"percent"`, otherwise `"count"`.
- `startDate` / `deadline`: `YYYY-MM-DD` calendar dates (rejects impossible
  dates such as `2026-02-30`), stored as UTC midnight instants so the entered
  date never shifts with timezone; `startDate <= deadline`.
- `status`: manually selectable `ACTIVE` (default), `PAUSED`, `COMPLETED`.
  `MISSED` exists in the enum and is rendered if present, but is a derived
  tracking outcome reserved for Phase 06 and is not manually selectable.
- `completedAt`: set to the current UTC instant when status becomes
  `COMPLETED` (preserved if already set while staying `COMPLETED`), and set to
  `null` when moving away from `COMPLETED`.

## Acceptance Criteria

- [x] Goals can be created, edited, and deleted with confirmation.
- [x] Target values are validated (`> 0`, engagement `<= 100`).
- [x] Date logic is validated (real calendar dates, deadline on/after start).
- [x] Goal statuses display correctly (`ACTIVE`, `PAUSED`, `COMPLETED`,
      `MISSED` if stored).
- [x] Data is saved to and read back from PostgreSQL.

## Verification Record

| Check | Command / Method | Result |
| --- | --- | --- |
| Type check / lint / build | `npm run typecheck`, `npm run lint`, `npm run build` | Pass, no warnings; `/[locale]/goals` uses Partial Prerender |
| E2E (headless Edge over CDP, dev) | 28 checks: auth redirect, login, AR empty/RTL, target/date/engagement validation, global + platform goal creation, platform/status/category filters + clear, edit prefill, `completedAt`, EN/LTR, delete confirmation, zero console errors | 28/28 pass, no console errors |
| Database state after E2E | `goal.deleteMany()` cleanup | 0 goals remain; test data removed |

### Review Pass — 2026-12-31

Issues found and fixed; the earlier 28-check run had not caught them:

1. **Editing a completed goal reopened it.** The edit form preselected `ACTIVE`
   for `COMPLETED` goals, so any save cleared `completedAt`. The form now keeps
   the stored status (`goals-manager.tsx`).
2. **Timestamps were stored shifted by the PostgreSQL server's timezone.**
   `@prisma/adapter-pg` drops the UTC offset on write and read, so with a
   `Africa/Cairo` server every instant was stored 2–3 hours off while still
   displaying correctly. The connection now runs with `timezone=UTC`
   (`src/server/db/prisma.ts`). Rows written before this fix keep the old
   shift; at the time only the 3 seeded `Platform` rows existed. A dev server
   started before this fix must be restarted: it caches the old connection.
3. **Oversized globe icon** in the "Global" badge, now sized by the badge.

| Check | Result |
| --- | --- |
| `typecheck`, `lint`, `build` | Pass |
| Goal validators, create and update schemas (11 cases) | Pass |
| E2E against `next start` with a throwaway PostgreSQL database and auth store (headless Edge, 29 checks, stored values read directly from PostgreSQL) | 29/29 pass, no console errors |

## Out of Scope (not done, intentionally)

- No progress percentage, days elapsed/remaining, overdue or missed-status
  computation, milestones UI, or achievements (Phase 06).
- No automatic `currentValue` updates or historical growth charts (Phases 06–08).
- No API sync (Phases 09–10).

## Decisions & Trade-offs

1. **Shared session guard.** `requireSession()` moved to
   `src/server/actions/session.ts` and reused by both `social-accounts.ts` and
   `goals.ts`; Server Actions still independently check Better Auth over POST.
2. **Calendar dates stored as UTC midnight.** `src/lib/dates.ts` adds
   `parseCalendarDate` and `formatCalendarDate` (formatted in `UTC`) so a
   deadline entered as `2026-12-31` always displays as `2026-12-31`, regardless
   of the app timezone (`Africa/Cairo` default) or server timezone.
3. **Client-side filters over serialized goals.** For a personal dashboard
   with a small number of goals, filtering in `GoalsManager` keeps the page
   shell static/PPR and makes filter changes instant without DB round-trips.
4. **Localized field errors by key.** `localizeFieldErrors` maps Zod field
   paths to dictionary strings; English Zod messages stay server-side.
5. **Placeholder typing narrowed.** `PlaceholderPage` now accepts only
   sections with placeholder strings, so real pages no longer need unused
   placeholder keys in the dictionary (`pages.goals` cleaned in both locales).

## Notes / Open Items

- Superseded by Phase 06: automatic completion, and Overdue instead of `MISSED`.
- `Goal` history and status transitions (e.g. automatic `MISSED`) belong to
  Phase 06; Phase 05 only stores the status the user selects.
- `unit` is derived internally from `category` and is not yet user-editable.
