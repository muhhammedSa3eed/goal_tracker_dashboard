# Phase 11 — Settings & Preferences

**Status:** Implemented — awaiting review
**Goal:** Control syncing and the dashboard from one page, with real effects.

## Decisions (confirmed with owner, 2026-12-31)

| Question | Decision |
| --- | --- |
| How long are synced counts kept? (D7) | All history is kept. After a chosen period, only the last synced value of each day stays. |
| Quiet hours | Left out: syncs are silent. |
| Backup and restore | Export only. Full backups use PostgreSQL's own tools (see `README.md`). |

## Settings and What They Do

| Setting | Effect |
| --- | --- |
| Automatic sync on/off | The worker stops or resumes. **Sync now** always works. |
| Hours between syncs (1–168) | Moves every next sync, counted from the last one. An account waiting after a failure keeps its pause. |
| Platforms to sync | The worker skips the others. |
| Automatic retry, 1–3 tries | Quick retries after temporary problems, or none. |
| Track this account | Same as pausing on the Platforms page: no automatic sync, left out of totals and charts. |
| Platform and period shown first | Starting filters of the Overview and Analytics. The Goals page is not affected. |
| Timezone | When a day starts: deadlines, charts, and thinning. |
| Date format | Dates on every page. Chart axes keep a short day and month, and date inputs follow the browser. |
| Theme | Applied at once. **Kept in the browser, not the database**, so pages can open in the right colors before any data loads (decision A9). |
| Old synced entries | Off by default. Thins entries older than 30, 90, or 365 days. |

Settings are checked on the server, saved per section, and used by the app and the
worker without a restart.

## Rules

- **Thinning** (`src/server/services/retention.ts`) deletes only synced entries that
  are followed on the same day by another synced entry for every count they hold.
  Charts stay identical, and hand-entered counts are never removed. The worker does
  it when it starts and then once a day. It cannot be undone; the page shows how
  many entries each choice would remove first.
- **Export** (`/api/export`) needs a session and lists every field by name, so
  tokens and internal sync state are never included. CSV text that a spreadsheet
  could run as a formula is made harmless.
- With a default platform or period saved, links to the other choices are explicit
  (`?platform=all`), so they can always be selected.

## Scope & Tasks

- [x] Automation, dashboard, account, and data settings listed above.
- [x] Last and next sync, manual sync, and reconnecting per account.
- [x] CSV and JSON export.
- [x] Clear success and failure messages.
- [ ] Quiet hours and restore — not adopted, by the decisions above.

## Technical Notes

- Migration `20270101120000_settings` adds columns to `AppSettings`; defaults leave
  behavior unchanged.
- Dates are formatted by `createDateFormatters`, which follows the saved settings.
- The placeholder components were removed: every page is now real.

## Verification Record — 2027-01-01

| Check | Result |
| --- | --- |
| `typecheck`, `lint`, `build` | Pass |
| Schedule rules, with retry options (15 checks) | Pass |
| Settings, thinning, export, and the real worker on a throwaway database (45 checks) | Pass |
| Settings E2E (headless Edge, 34 checks) | Pass, no console errors |
| Phase 05–10 regressions: rules (50), services (189), E2E (142) | Pass; the worker E2E timed out once under heavy load and then passed 6 times, cause not found |
