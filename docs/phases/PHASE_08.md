# Phase 08 — Analytics & Charts

**Status:** Implemented — awaiting review
**Goal:** Show how audience, views, and goals change over time, from saved history.

## Decisions (confirmed with owner, 2026-12-31)

| Question | Decision |
| --- | --- |
| Where do view counts come from before Phase 09? | Total views are entered by hand next to the follower count. They are shown per platform and never added together across platforms. |
| What does the goals chart show? | Progress over time. History is recorded from this phase on; earlier values were never stored. |
| How are mistyped counts handled? | Charts use the last entry of each day, and any hand-entered count can be deleted. |

D6 (metrics per platform) is settled for followers/subscribers and total views
only; other metrics are decided in Phase 09.

## Scope & Tasks

- [x] Recharts adopted (3.x).
- [x] Audience Growth line chart, one line per platform.
- [x] Views chart, one small chart per platform.
- [x] Goals Progress chart for a chosen goal.
- [x] Platform comparison table: latest count and change in the period.
- [x] 7 / 30 / 90 days and all-time filters, plus a platform filter, in the URL.
- [x] Empty, loading, and error states; a numbers table under each chart.
- [ ] Content Publishing Activity chart — **still open**: the roadmap asks for it
  once publishing data exists. Phase 09 saves post counts but not posts or dates.

## History Rules

Pure rules: `src/lib/analytics.ts`. Reads: `src/server/services/analytics.ts`.

- Days are calendar dates in the app timezone. "7 days" is today and the six days
  before it.
- Each metric uses its own last entry per account and day, so an entry without
  views hides nothing.
- A platform's total carries each account's last value forward. Accounts with
  tracking paused are left out, so the latest totals match the overview.
- **Change** compares each account with itself, from its value at the start of the
  period (or its first entry after that). An account's first entry raises the
  line but is never counted as growth. One entry alone shows no change.
- Dots mark days with an entry. A value carried to the edge of the period has no
  dot, and the tooltip says it is unchanged.
- Goal progress is measured against the target the goal had at the time, drawn in
  steps, and holds until today.
- Only entries marked `source: "manual"` can be deleted; synced history cannot.

## Technical Notes

- Migration `20261231180000_goal_history` adds `GoalProgressEntry` and gives each
  existing goal one starting entry. Entries are written with every goal change,
  in the same transaction, only when the value or target changed.
- Charts use a true time axis. Plots are laid out left-to-right and mirrored
  through the axes for Arabic, because `dir="rtl"` flips SVG text.
- Platform colors are fixed (`--chart-1..3`). The dark steps were adjusted to pass
  contrast and color-blindness checks.

## Verification Record — 2026-12-31

| Check | Result |
| --- | --- |
| `typecheck`, `lint`, `build` | Pass |
| History rules (22 checks) | Pass |
| Analytics services on a throwaway PostgreSQL database (25 checks) | Pass |
| Analytics E2E against `next start` with throwaway data (headless Edge, 25 checks) | Pass, no console errors |
| Phase 05–07 regressions: rules (28), services (54), E2E (72) | Pass |

## Known Limits

- A mistyped goal value corrected on a later day stays in that goal's history;
  deleting entries covers account counts only.
- No predictions or advanced reports (out of scope).
