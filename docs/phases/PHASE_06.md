# Phase 06 — Goals Tracking System

**Status:** Implemented — awaiting review
**Goal:** Calculate goal progress and record achievements automatically.

## Decisions (confirmed with owner, 2026-12-31)

| Question | Decision |
| --- | --- |
| How is `currentValue` updated? | Manually, through a quick **Update value** action. Automatic updates from metric snapshots move to Phase 09, when real snapshots exist (revises D2). |
| What happens at the target? | The goal completes automatically and its achievement is recorded. |
| How is progress calculated? | `currentValue / targetValue`. |
| What happens to the achievement when a goal is reopened? | The first achievement is kept permanently; completing the goal again adds nothing. |

## Scope & Tasks

- [x] Progress percentage, days elapsed, and days remaining.
- [x] Not started / In progress / Completed / Overdue (plus Paused) states.
- [x] Current-value update mechanism.
- [x] Milestones: add, edit, delete, and automatic reached/not-reached.
- [x] Achievement recorded on completion, with date and duration.
- [x] Duplicate achievements prevented.

## Rules

Pure rules live in `src/lib/goal-tracking.ts`; writes go through
`src/server/services/goals.ts`.

- **Today** is the calendar date in `AppSettings.timezone` (default
  `Africa/Cairo`).
- **State** is derived on read, first match wins: Completed, Paused, Not started
  (`today < startDate`), Overdue (`today > deadline`; the deadline day itself is
  not overdue), In progress. `MISSED` stays in the enum but is never written.
- **Progress** is rounded down and capped at 100%; 100% appears only when the
  target is reached.
- **Days elapsed** stop counting at completion and are never negative.
- **Completion:** an active goal at or above its target becomes `COMPLETED`.
  Paused goals stay paused and complete when resumed. A goal can also be
  completed by hand before its target.
- **Reopening:** a completed goal that had reached its target becomes active
  again when its value drops below the target (or the target is raised above it).
  Choosing "Active" while the value is still at the target completes it again. A
  goal completed by hand early stays completed until its status is changed.
- **Milestones** must be above 0 and below the goal target, and a goal target
  cannot be lowered to or below an existing milestone. Dropping below a milestone
  clears its reached date.
- **Achievements** store `unlockedAt` and `durationDays` (start date to
  completion date, minimum 0). They survive deletion of the goal.

## Technical Notes

- Migration `20261231120000_goal_tracking` adds `Achievement.durationDays` and
  makes `Achievement.goalId` unique.
- Goal value, status, milestones, and achievement change in one transaction with
  the goal row locked; the unique constraint is the final duplicate guard.
- Day counts use `Intl` unit formatting for correct Arabic plurals.

## Verification Record — 2026-12-31

| Check | Result |
| --- | --- |
| `typecheck`, `lint`, `build` | Pass |
| Pure rules: date boundaries, Cairo midnight, clock change, rounding, status rules (28 checks) | Pass |
| Services on a throwaway PostgreSQL database: completion paths, reopening, 6 simultaneous completions, milestones, deletion, migration/schema match (32 checks) | Pass |
| E2E against `next start` with throwaway data, including the Phase 05 checks (headless Edge, 42 checks) | Pass, no console errors |

## Out of Scope

- Automatic values from snapshots (Phase 09) and an achievements feed (Phase 07).
- Predicting when a goal will be reached, and advanced growth analysis.
