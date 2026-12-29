# Phase 02 — UI Foundation

**Status:** Implemented — awaiting review
**Goal:** Build the shared visual shell and reusable UI components for the
dashboard.

## Scope & Tasks

- [x] Dashboard layout.
  - Root layout moved to `src/app/[locale]/layout.tsx` so `<html lang dir>` is
    rendered on the server for both languages.
  - Shell: `SidebarProvider` → `AppSidebar` (the console) + `SidebarInset`
    (`<main>`) with a sticky translucent `AppHeader`, a faint dot grid behind
    the workspace (`.app-grid`), and the page container.
- [x] Sidebar navigation.
  - shadcn `Sidebar` with `collapsible="icon"` on desktop and a modal sheet on
    mobile. Sits on the right in Arabic (`side="right"`) and on the left in
    English (`side="left"`).
  - Links: Overview, Platforms, Goals, Analytics, and Settings (footer). The
    active link gets an amber "signal" tally bar on its inline-start edge.
  - Brand lockup uses the `SignalMark` SVG (four rising bars, last bar amber).
  - Collapsed rail shows tooltips; tooltip side follows `dir`.
  - On mobile, choosing a link closes the sheet before/while navigating.
- [x] Header.
  - Localized sidebar trigger (`SidebarTrigger` with `PanelLeft`/`PanelRight`
    icon depending on direction), current section label, language switch,
    theme dropdown. Sticky, translucent, blurred.
- [x] Color, font, and spacing system.
  - "Signal Room" design tokens in `src/app/globals.css`: cool paper light mode,
    ink-navy dark mode, ultramarine primary, amber `--signal` accent, an
    always-dark navy sidebar in both themes, and `--chart-1..5` reserved for
    Phase 08 (ultramarine, amber, teal, rose, violet).
  - Fonts via `next/font/google`: **IBM Plex Sans Arabic** (Arabic UI),
    **IBM Plex Sans** (Latin UI), **IBM Plex Mono** (version labels, error
    references). `html[lang="ar"]` switches `--font-sans` to the Arabic family.
  - Radii derive from `--radius: 0.75rem` (`sm`–`4xl`). Spacing uses Tailwind's
    default 0.25rem base scale; the shell and page container use a fixed rhythm
    (`gap-6 sm:gap-8`, `px-4 sm:px-6 lg:px-10`, `py-6 sm:py-8`).
  - Reduced-motion users get effectively instant transitions.
- [x] Responsive design.
  - Desktop: fixed/collapsible sidebar + inset content. Mobile (`< 768px`):
    sidebar becomes a sheet; header actions stay reachable; no horizontal
    overflow at 390×844 in either language.
- [x] Dark / Light / System theme (D1 resolved by the user).
  - Light, Dark, and System options in the header dropdown; preference is
    stored in `localStorage` under `theme` and survives reloads and locale
    switches. System mode follows the OS and updates live when it changes.
- [x] Shared UI components.
  - shadcn/ui primitives added to `src/components/ui/`: `sidebar`, `sheet`,
    `dialog`, `dropdown-menu`, `tooltip`, `card`, `table`, `badge`, `alert`,
    `empty`, `skeleton`, `separator`, `input` (joining `button`). They are
    source-owned and ready for later phases; Phase 02 uses `button`, `sidebar`,
    `dropdown-menu`, `tooltip`, `separator`, `badge`, `empty`, `alert`, and
    `skeleton`.
  - Composite components in `src/components/shared/`: `SignalMark`,
    `PlaceholderPage`, `PlaceholderState`.
- [x] Loading, Empty, and Error states.
  - `src/app/[locale]/(app)/loading.tsx`: skeleton mirroring the page header
    and content panel, with an accessible localized status label.
  - `src/app/[locale]/error.tsx`: localized error alert with a "Try again"
    button using Next 16.5's `retry()`; never prints raw error messages, only
    an optional digest reference.
  - `src/app/[locale]/not-found.tsx` + `src/app/[locale]/[...notFound]`:
    localized 404 inside the shell with a link back to the overview, returning
    HTTP 404.
  - Empty placeholders on all five routes honestly state that the feature is
    not built yet and name the phase that will deliver it — no sample or mock
    data is shown.

## Out of Scope (not done, intentionally)

- No database, API routes, or data fetching (Phase 03+).
- No real platforms, goals, analytics, or settings features (Phases 04–11).
- No demo/sample data; placeholder pages contain no fake numbers.
- No separate `/design` style-guide route (not requested; states are exercised
  by the real routes).
- No charts (Phase 08) — only the chart color tokens are defined.

## Acceptance Criteria

- [x] Basic navigation between pages works (sidebar links, mobile sheet links,
    404 back link, language switch preserves the current page).
- [x] The interface suits large screens and mobile (`1440×900` and `390×844`
    verified in RTL and LTR, light and dark).
- [x] Shared components are not duplicated (one `ui/` set, one `PlaceholderPage`
    / `PlaceholderState` pair, shared dictionaries).
- [x] Loading, empty, and error states are clear and localized.
- [x] No experimental data is presented as real data.

## Verification Record

| Check | Command / Method | Result |
| --- | --- | --- |
| Type check | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass, no warnings |
| Production build | `npm run build` | Pass; `/ar*` and `/en*` pages prerendered, proxy active, catch-all 404 route built |
| Locale routing | `curl` against dev and `next start` | `/` → 307 to `/ar` (or `/en` with `NEXT_LOCALE=en`), `/ar` 200, `/en/goals` 200, `/ar/nope` and `/en/nope` 404 |
| Browser interaction suite (dev + production) | Headless Edge over CDP, 31 checks each run | 31/31 pass in dev and 31/31 in production |
| A11y / structure | Suite checks `lang`/`dir`, localized `aria-label`s driving the switchers, and active nav state; `SidebarInset` renders the single `<main>` landmark | Pass |
| Mobile | Emulated `390×844`: no horizontal overflow, header trigger visible, sheet opens from the correct side, selecting a link closes the sheet | Pass |

Browser suite coverage (run against both `next dev` and `next start`):

- Arabic first visit: `lang="ar" dir="rtl"`, sidebar on the right, Overview
  active, no horizontal overflow, light theme resolved from OS preference.
- Theme dropdown: switching to Dark sets `.dark`, persists in `localStorage`,
  survives reload/navigation, and updates computed body/sidebar colors.
- Sidebar collapse: toggles to `data-state="collapsed"` at 48 px width.
- Language switch: `/ar/goals` → `/en/goals`, `lang="en" dir="ltr"`, sidebar
  moves left, `NEXT_LOCALE=en` cookie set, theme preserved, `/` honours cookie.
- 404: localized "Page not found" UI inside the shell; link back to overview
  works.
- Mobile: sheet opens from the inline-start side with all nav entries; opening
  a link navigates and closes the sheet; language switch works after switching
  locale.
- Console: no errors or warnings on hard loads, client locale switches, or the
  404 route (checked separately with a console listener in dev).

## Decisions Made in This Phase

1. **Themes (D1):** Dark + Light + **System** with a header dropdown. System
   follows `prefers-color-scheme` live.
2. **Languages:** Arabic **RTL** by default with an English toggle. Every page
   lives under `/ar/...` or `/en/...`; `src/proxy.ts` redirects non-prefixed
   paths to `NEXT_LOCALE` (cookie) or Arabic. Locale switch is a client
   navigation that swaps the first path segment and stores the cookie.
3. **Root layout under `[locale]`:** `<html lang dir>` is server-rendered per
   language, and both locales are statically prerendered
   (`generateStaticParams`). A cookie-reading root layout was rejected because
   `cacheComponents` would force dynamic rendering of the whole shell.
4. **Dictionaries in `src/i18n/`:** typed TypeScript dictionaries (`ar.ts`,
   `en.ts`, `Dictionary` derived from English). No runtime i18n library, no
   route-based message loading — small, typed, and zero client bundle
   overhead beyond the strings used.
5. **Tokens use CSS `light-dark()`:** each color token is declared once as
   `light-dark(light, dark)`; `:root` has `color-scheme: light dark` and the
   provider pins `.light` / `.dark` on `<html>`. This replaced `next-themes`:
   the library injects a `<script>` via a client provider, and React 19.3 flags
   any `<script>` in the root layout in development when the layout re-renders
   on client navigation (locale switch, 404). No inline script is rendered in
   the React tree. The provider applies the stored choice in a layout effect
   and guards hydrated-only UI with `useMounted`.
   **Trade-off:** the server HTML has no theme class, so the very first paint
   follows the OS preference; a visitor whose saved Light/Dark choice differs
   from the OS may see one frame in the OS theme on a hard load before the
   stored class is applied. System-mode users and first-time visitors paint
   correctly. Eliminating that frame would require either an inline pre-paint
   script (rejected: dev console error) or a theme cookie read in the root
   layout (rejected: makes every page dynamic under `cacheComponents`).
6. **Sidebar stays ink-navy in both themes** ("the console"), with an amber
   tally bar as the single active indicator. The workspace changes between
   paper and ink; the console anchors both.
7. **Pages in an `(app)` route group:** `loading.tsx` lives in
   `[locale]/(app)/` so it wraps real pages but not the catch-all 404 route.
   The catch-all calls `notFound()` and exports `instant = false` (a 404 is
   allowed to block); returning it in a loading boundary would stream a 200
   shell first.
8. **RTL-ready shadcn primitives:** generated components were adjusted to use
   logical utilities (`ps/pe/ms/me/start/end`, `border-s`) and direction-aware
   icons (`rtl:rotate-180` on submenu chevrons) instead of physical
   left/right. `SidebarProvider` receives `dir` and exposes it in context so
   the collapsed tooltip opens on the correct side. `SidebarTrigger` accepts a
   localized `label` and swaps `PanelLeft`/`PanelRight`.
9. **Placeholders instead of demo data:** each route renders `PlaceholderPage`
   with a phase badge and a sentence naming the future phase. No fake totals,
   charts, or accounts are shown.

## Notes / Open Items

- Remaining open product decisions D2–D8 are tracked in
  `docs/PROJECT_CONTEXT.md`; they are not needed until Phases 04–11.
- `loading.tsx` and `error.tsx` exist and are typed/built; because every page
  is currently static and none fetches data, the loading skeleton only shows
  on slow navigations and the error boundary has no natural trigger yet. Both
  will be exercised naturally when data loading arrives in Phase 03+.
- Language switching remounts the shell in the new direction; a brief
  cross-fade was not added (not required, and the reduced-motion rule is
  respected).
- Original roadmap file `Content_Hub_Development_Roadmap (1).md` was left
  untouched.
