# Phase 07 — Dashboard Overview

**Status:** Implemented — awaiting review
**Goal:** Summarize accounts and goals on the home page, from real data only.

## Decisions (confirmed with owner, 2026-12-31)

| Question | Decision |
| --- | --- |
| Where do follower counts come from before Phase 09? | Entered by hand per account, each saved as a dated snapshot. |
| What does Overall progress measure? | The average progress of active goals. |
| Which filters? | Platform only. Period filters come with the charts in Phase 08. |

## Scope & Tasks

- [x] Total followers/subscribers, with a per-platform breakdown.
- [x] Active goals, completed goals, and overall progress.
- [x] Recent achievements and upcoming deadlines (up to 5 each).
- [x] Platform filter in the URL (`?platform=`), kept when switching language.
- [x] Links to the matching goals list, the exact goal, or the platform page.
- [x] Empty states for each widget and for first use.
- [x] **Update followers** action on the Platforms page.

## Widget Sources & Rules

Pure rules: `src/lib/overview.ts`. Reads: `src/server/services/overview.ts`.

| Widget | Source and rule |
| --- | --- |
| Followers and subscribers | Sum of each account's newest `MetricSnapshot` with a follower count. Accounts with tracking paused are left out. Accounts without a count are reported as missing, never as 0. |
| Audience by platform | The same rule per platform, with the date of the oldest count used. |
| Active goals | Goals in progress or overdue; the overdue count is shown separately. |
| Completed goals | Goals with status `COMPLETED`, next to the total number of goals. |
| Overall progress | Average of the active goals' capped progress, rounded down; "—" when there are none. |
| Upcoming deadlines | In-progress and not-started goals due today or later, soonest first. |
| Recent achievements | `Achievement` rows, newest first, including those of deleted goals. |

- Selecting a platform leaves out global goals, as on the Goals page; the page
  says so.
- Manual counts are stored with `rawPayload: { "source": "manual" }`. They never
  change `lastSyncedAt` or the connection status.
- (Phase 07 behavior; Phase 08 added deletion and the last-entry-of-day rule.)
  Snapshots are append-only: a mistyped count is corrected by saving again, and
  the wrong entry stays in the history. **Phase 08 must decide how charts treat
  several entries on one day** (for example, use the last one).
- Follower counts do not update goal values; those stay manual until Phase 09.

## Supporting Changes

- The Goals page accepts `platform`, `status`, `category`, and `goal` in the URL,
  and has an "Active" status filter. Links always apply their own filters, while
  browser back/forward keeps the ones left behind (`bfcacheId` key).
- `ensurePlatforms()` now inserts with duplicates skipped. The previous parallel
  upserts could fail when two reads ran at once on an empty database.
- Goal and account changes also refresh the overview.
- No migration was needed.

## Verification Record — 2026-12-31

| Check | Result |
| --- | --- |
| `typecheck`, `lint`, `build` | Pass |
| Overview data rules on a throwaway PostgreSQL database (22 checks) | Pass |
| Phase 06 service checks (32) | Pass |
| Overview E2E against `next start` with throwaway data (headless Edge, 30 checks) | Pass, no console errors |
| Phase 05–06 goals E2E (42 checks) | Pass, no console errors |

## Out of Scope

- Charts and period filters (Phase 08); synced platform data (Phase 09).
