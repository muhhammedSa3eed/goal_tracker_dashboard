# Phase 09 — Social Media API Integration

**Status:** Implemented — **not yet verified with live accounts**; awaiting the
owner's credentials ([setup steps](../PLATFORM_SETUP.md)) and review
**Goal:** Connect accounts to the official APIs and save the counts they allow.

## Decisions (confirmed with owner, 2026-12-31)

| Question | Decision |
| --- | --- |
| Which platforms? | YouTube and Instagram. TikTok stays manual. |
| YouTube access | Sign in with Google (OAuth). |
| Instagram access | Sign in with Instagram (OAuth). |
| Do synced counts update goals? | Chosen per goal, with an **Update automatically** switch on Followers goals. |

**Why TikTok stays manual:** its sign-in accepts only registered `https`
addresses, and its review guidelines refuse apps for private or personal use. That
leaves only its sandbox.

## Metrics per Platform (D6)

| Metric | YouTube | Instagram | TikTok |
| --- | --- | --- | --- |
| Followers / subscribers | Yes; Google rounds the public count down to 3 significant figures | Yes | By hand |
| Lifetime total views | Yes | **Not offered** with Instagram Login; by hand | By hand |
| Number of posts | Public videos | Media count | Not stored |
| Publishing dates (Phase 08 activity chart) | Not fetched | Not fetched | No |
| Daily views, demographics | Not fetched | Not fetched; needs another permission | No |

## Scope & Tasks

- [x] API requirements, permissions, and limits studied for all three platforms.
- [x] YouTube and Instagram sign-in, metrics, and storage.
- [x] Tokens encrypted at rest; expiry and renewal handled.
- [x] A common data shape that keeps "not provided" separate from 0.
- [ ] TikTok sign-in and metrics — not built, by the decision above.
- [ ] Content publishing activity chart — still open: posts are not fetched yet.

## Acceptance Criteria

- [ ] Integrations work against the live services — **needs the owner's accounts.**
  Built from the official documentation and tested with simulated responses only.
- [x] Least data: one read-only permission per platform; only counts are stored.
- [x] Tokens never reach the client or logs.
- [x] One platform failing does not affect another.
- [x] Available and unavailable metrics are documented above.
- [x] Limits respected: one API call per sync (1 of YouTube's 10,000 daily units), at
  most one successful sync per account per minute, and no automatic retries.

## How It Works

- **Sign-in:** a session-checked action stores a random `state` in an encrypted,
  `httpOnly`, 10-minute cookie. The callback checks the session, the state, and the
  platform, and clears the cookie whatever the result.
- **Identity:** the signed-in channel or profile must match the account's handle,
  and can be linked to only one account.
- **Tokens:** AES-256-GCM in `PlatformConnection`, bound to the account and field.
  Only `connection-tokens.ts` reads them. Disconnecting or deleting removes them;
  Google's grant is also revoked when no other channel uses it.
- **Renewal:** Google's one-hour token is renewed when needed; Instagram's 60-day
  token is renewed by a sync once it is 7 days old.
- **Failures:** each attempt is logged with a category only. A dead token marks the
  account for **Connect again**; quota, network, and outage errors keep the
  connection. Failures never change saved counts.
- **Manual counts:** a connected account's synced counts cannot be typed in.
- **Automatic goals:** an active Followers goal takes the overview's total for its
  platform (all platforms for a global goal) after any change to counts or tracked
  accounts. It stops once completed or paused, so a lost follower never reopens a
  finished goal. With no counts saved, the value is left alone.

## Technical Notes

- Migration `20261231210000_platform_connections` adds `PlatformConnection`,
  `Goal.autoUpdate`, and one linked account per external id.
- Counts above the database's integer limit are treated as not provided.
- `revalidateDashboard()` lists exact pages: revalidating the whole layout made
  Next.js fail on the `[slug]` fallback page.

## Verification Record — 2026-12-31

| Check | Result |
| --- | --- |
| `typecheck`, `lint`, `build` | Pass |
| Encryption, sign-in, tokens, sync, and goal rules with simulated providers on a throwaway database (72 checks) | Pass |
| E2E with intercepted provider pages (headless Edge, 27 checks) | Pass, no console errors. |
| Phase 05–08 regressions: rules (50), services (79), E2E (97) | Pass |
| Live Google and Instagram accounts | **Not done** |

## Left for Phase 10

- Scheduled syncing, retries, `nextSyncAt`, and preventing overlapping syncs. Until
  then an Instagram connection expires if nobody syncs it for 60 days.
