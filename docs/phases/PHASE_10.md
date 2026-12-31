# Phase 10 — Automation & Sync Engine

**Status:** Implemented — **not yet verified with live accounts** (as Phase 09);
awaiting review
**Goal:** Keep connected accounts up to date automatically and reliably.

## Decisions (confirmed with owner, 2026-12-31)

| Question | Decision |
| --- | --- |
| One schedule or one per account? (D8) | One shared interval for all connected accounts. Single accounts can be paused. |
| How often? | Every 6 hours by default, never under 1 hour. Editable in Settings since Phase 11. |
| How is it switched on? | On by default; it happens while the worker runs. |

## Running It

```powershell
npm run worker
```

Keep it open in a second terminal, next to the app. Stop it with Ctrl+C: it finishes
the current account first. After the computer was off, each account syncs once, not
once per missed time. The Platforms page says whether the worker is running.

## Scope & Tasks

- [x] Scheduler with a fixed, short check (every minute).
- [x] Settings read from the database (`AppSettings`).
- [x] Due accounts selected by `nextSyncAt`, and only those synced.
- [x] `lastSyncedAt` and `nextSyncAt` updated.
- [x] Manual sync, kept from Phase 09 and sharing the same code.
- [x] Sync log with trigger, result, reason, and time, shown per account.
- [x] Retry policy, rate limits, and temporary errors.
- [x] No overlapping syncs of one account.
- [x] A failed sync never replaces the last good data.

## Rules

Timing rules: `src/lib/sync-schedule.ts`. Scheduling:
`src/server/services/sync-scheduler.ts`. Syncing: `src/server/services/connections.ts`.

| Result | What happens next |
| --- | --- |
| Success | Next sync after the interval; the retry count resets. |
| Temporary failure (timeout, outage) | Retry after 5, 15, then 60 minutes, then the normal schedule. |
| Rate limit | The account waits for the interval, and the rest of that platform at least 1 hour. |
| Missing setup, permission, or unexpected answer | Normal schedule, no quick retry. |
| Ended sign-in | Stops until **Connect again**. |

- **Due** means connected, not paused, automatic sync on, and `nextSyncAt` reached.
- **Sync now** works with automatic sync off. It allows one try per minute, waits an
  hour after a rate limit, and a failed try leaves the schedule alone.
- **Lease:** a sync claims the account with one conditional update for 2 minutes,
  and can save only while it holds the claim. A crash frees the account when the
  claim expires. Disconnecting, deleting, or connecting again ends the claim, so a
  late result is dropped.

**Fixed from Phase 09:** disconnecting while a sync was running could restore the
connection.

## Technical Notes

- Migration `20270101090000_sync_engine` adds the schedule and lease to
  `PlatformConnection`, `SyncLog.trigger`, `WorkerStatus`, and new `AppSettings`
  defaults.
- `tsx` was added so Node.js can run the worker with the app's TypeScript and
  `@/` imports.
- The worker needs Node.js 22.9 or newer, for `--env-file-if-exists`.
- Several workers can run at once without duplicate calls.
- The worker logs only counts and failure categories.

## Verification Record — 2026-12-31

| Check | Result |
| --- | --- |
| `typecheck`, `lint`, `build` | Pass |
| Schedule rules (13 checks) | Pass |
| Scheduling, overlaps, failures, and the real worker process, with simulated providers on a throwaway database (38 checks) | Pass |
| E2E with the real worker (headless Edge, 18 checks, including returning to pages visited before a sync) | Pass, no console errors |
| Phase 05–09 regressions: rules (50), services (151), E2E (124) | Pass |
| Live Google and Instagram accounts | **Not done** |

Stopping was tested by raising the same signal inside the worker, since Windows
cannot send Ctrl+C to a background test process.

## Out of Scope

- Settings controls, chosen platforms, and retry options (added in Phase 11).
- Starting the worker automatically with the computer.
