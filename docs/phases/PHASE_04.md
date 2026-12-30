# Phase 04 — Platforms Management

**Status:** Implemented — awaiting review
**Goal:** Manage the YouTube, Instagram, and TikTok accounts inside the app.

## Scope & Tasks

- [x] Platforms & accounts page (`/ar/platforms`, `/en/platforms`) reading real
  rows from PostgreSQL (fixed three platforms ensured idempotently via
  `prisma.platform.upsert` with `update: {}`). No mock or sample accounts.
- [x] Add an account for YouTube, Instagram, or TikTok: display name, handle,
  and profile URL; platform selected in the form (or preset on a detail page).
- [x] Store name, handle, and URL; `externalAccountId` remains empty until
  official API integration (Phase 09).
- [x] Edit account display name, handle, and URL (platform is immutable).
- [x] Delete an account after an explicit confirmation dialog; deleting cascades
  to `MetricSnapshot` and `SyncLog` rows.
- [x] Pause / resume tracking via `SocialAccount.isActive`, with a visible
  "Tracking paused" badge.
- [x] Connection & last-sync status shown honestly: every new account is
  `MANUAL` ("Manual (not API-connected)"), `lastSyncedAt` is `null` ("Never").
  No fake API-connected state.
- [x] Dedicated per-platform detail pages: `/[locale]/platforms/{youtube,
  instagram, tiktok}`, with a back link and the same management controls scoped
  to that platform.
- [x] Server-side Zod validation, session-checked Server Actions, and safe
  localized error messages (including duplicate handle/URL detection).

## Duplicate Rules

1. **One account per `(platform, handle)`**, enforced by the database unique
   index `SocialAccount_platformId_handle_key`. Handles are normalized before
   validation and saving: leading `@` characters are stripped and the value is
   lowercased. Allowed characters: letters, digits, `.`, `_`, `-` (1–60 chars).
2. **One account per `(platform, profile URL)`**, checked in the service layer
   by normalizing the URL (http/https scheme, lowercased host, path, and query;
   trailing slashes removed).
3. On conflict, the client shows a specific localized message instead of a
   generic save failure.

## Acceptance Criteria

- [x] Accounts can be created, edited, paused/resumed, and deleted.
- [x] URLs and all other inputs are validated on the server.
- [x] Saving a profile URL never marks an account as API-connected.
- [x] Connection status (manual / paused / last sync) is clearly displayed.
- [x] Duplicate/conflicting entries are prevented by explicit rules.

## Verification Record

| Check | Command / Method | Result |
| --- | --- | --- |
| Type check / lint / build | `npm run typecheck`, `npm run lint`, `npm run build` | Pass, no warnings; platform routes use Partial Prerender |
| E2E (headless Edge over CDP, dev) | 20 checks: auth redirect, login, AR/EN rendering, create, duplicate handle, duplicate URL, edit, pause/resume, detail page, delete confirmation, unknown slug, console errors | 20/20 pass; no console errors |
| Database state after E2E | `socialAccount.findMany()` | Empty (test account deleted via UI); only the three fixed platform rows remain |
| Localization | `/ar/platforms` RTL + Arabic strings; `/en/platforms/youtube` LTR + English strings; `lang`/`dir` assertions | Pass |

## Out of Scope (not done, intentionally)

- No OAuth, token encryption, or official API calls (Phase 09).
- No metric fetching, snapshots, or sync logs from real platforms (Phases 09–10).
- No goals, charts, or settings (Phases 05–11).

## Decisions & Trade-offs

1. **Manual status (`MANUAL`) for every UI-created account.** Saving a URL is a
   bookmark, not an API connection. `connectionStatus` is set explicitly to
   `MANUAL`, and `lastSyncedAt` stays `null` until a real sync runs.
2. **Server-rendered data region with `<Suspense>`.** The page shell and header
   prerender; `PlatformsContent` calls `connection()` and queries PostgreSQL at
   request time, so navigation stays instant while data streams.
3. **Form dialogs are client-side; all rules are enforced on the server.** The
   `required` / `type="url"` attributes are only a convenience; the Zod schemas
   and service checks are authoritative.
4. **Unknown platform slug shows the localized 404 view inside the shell.**
   Because `(app)/loading.tsx` provides a Suspense boundary for streamed data,
   `notFound()` from the PPR detail page renders the 404 UI in the streamed
   response (HTTP 200 for that slug request). The private, authenticated
   dashboard makes HTTP status for invalid slugs non-critical; keeping instant
   navigations is preferred.
5. **Platform names receive dedicated Arabic labels** (`يوتيوب`, `إنستغرام`,
   `تيك توك`) in `src/i18n/dictionaries/ar.ts`, while `Platform.name` in the
   database stays the canonical Latin name.

## Notes / Open Items

- Open decision D3 (scope limited to Goals + Analytics, or content management
  too) is needed before Phase 05; nothing in Phase 04 assumes an answer.
- `Platform` rows are created on demand; there is no separate seed script.
