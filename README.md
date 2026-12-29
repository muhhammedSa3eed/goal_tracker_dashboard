# Content Hub

A personal dashboard for tracking social media performance and goals across
**YouTube**, **Instagram**, and **TikTok** — audience growth, views, measurable
goals, charts, and reports.

> **Status:** Phase 01 (Project Foundation) is accepted; Phase 02 (UI
> Foundation) is implemented and awaiting review. The dashboard pages are honest
> placeholders, and the database and platform integrations are not built yet.
> No sample or mock data is shown anywhere.

## Tech Stack

| Technology | Version | Purpose |
| --- | --- | --- |
| [Next.js](https://nextjs.org) | 16.5.3 (App Router, Turbopack) | Application framework (UI + backend) |
| [React](https://react.dev) | 19.3.1 | UI library |
| [TypeScript](https://www.typescriptlang.org) | 5.x (strict) | Type safety |
| [Tailwind CSS](https://tailwindcss.com) | 4.x | Styling |
| [shadcn/ui](https://ui.shadcn.com) | 4.x (`base-nova`, Base UI) | UI components (source owned by this repo) |
| IBM Plex Sans Arabic / Sans / Mono | via `next/font/google` | UI fonts for Arabic, Latin, and mono labels |
| [ESLint](https://eslint.org) | 10.x (`eslint-config-next`) | Linting |

Planned for later phases (not installed yet): PostgreSQL, Prisma, Zod, React
Hook Form, Recharts, and a standalone Node.js worker.

## Prerequisites

- **Node.js 20.9 or newer** (developed on Node 24)
- **npm** (the repo uses `package-lock.json`; do not mix package managers)
- Git

PostgreSQL is **not required** until Phase 03.

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file (optional in Phase 01)
cp .env.example .env.local        # macOS / Linux / Git Bash
# Copy-Item .env.example .env.local   # PowerShell

# 3. Start the development server
npm run dev
```

Open <http://localhost:3000> — the proxy redirects `/` to `/ar` (Arabic, RTL by
default) or to `/en` (English, LTR) when the `NEXT_LOCALE=en` cookie is set.
Use the language switch in the header to change locale; the current section is
kept.

`.env.local` is git-ignored and must never be committed. No phase reads
environment variables yet; the keys in `.env.example` are placeholders reserved
for later phases and documented there.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server (Turbopack) |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |

## Architecture Decision

- **Next.js is the UI and the primary backend.** Pages, layouts, Server Actions,
  and Route Handlers live in the same Next.js application.
- **There is no separate Express server.**
- **Background work runs in an independent Node.js worker** (`worker/`), added
  in Phase 10 for scheduled sync jobs. It is not part of the Next.js request
  path and shares the same database.

More detail: [docs/architecture/SYSTEM_DESIGN.md](docs/architecture/SYSTEM_DESIGN.md).

## Routes & Interface (Phase 02)

| Route | Section | Current content |
| --- | --- | --- |
| `/ar`, `/en` | Overview | Placeholder (Phase 07) |
| `/ar/platforms`, `/en/platforms` | Platforms | Placeholder (Phase 04) |
| `/ar/goals`, `/en/goals` | Goals | Placeholder (Phase 05) |
| `/ar/analytics`, `/en/analytics` | Analytics | Placeholder (Phase 08) |
| `/ar/settings`, `/en/settings` | Settings | Placeholder (Phase 11) |

- **Layout:** collapsible sidebar (icon rail on desktop, sheet on mobile; right
  side in Arabic, left in English), sticky header with the current section,
  language switch, and theme menu, over a dot-grid workspace.
- **Themes:** Light / Dark / System, stored in `localStorage` (`theme`), system
  follows the OS live. Tokens live in `src/app/globals.css` (CSS
  `light-dark()` values); the provider is in
  `src/components/layout/theme-provider.tsx`. There is no inline theme script,
  so first paint follows the OS preference.
- **Languages:** Arabic RTL default and English LTR, chosen with the header
  switch (sets the `NEXT_LOCALE` cookie). Strings live in
  `src/i18n/dictionaries/{ar,en}.ts`; both are type-checked against
  `Dictionary`.
- **States:** localized loading skeleton (`(app)/loading.tsx`), error boundary
  (`error.tsx`), and 404 inside the shell (`not-found.tsx` + catch-all).

## Project Structure

```text
src/
├── app/
│   ├── globals.css       # Tailwind, design tokens, base layer
│   └── [locale]/         # Root layout + shell; (app)/ holds the pages
├── components/
│   ├── ui/               # shadcn/ui primitives (generated, owned by this repo)
│   ├── layout/           # App shell: sidebar, header, switchers, theme provider
│   └── shared/           # Reusable app components (SignalMark, placeholders…)
├── hooks/                # Client-side React hooks (use-mobile, use-mounted)
├── i18n/                 # Locale config, typed dictionaries, dictionary loader
├── lib/                  # Framework-agnostic helpers (cn, theme constants, …)
├── proxy.ts              # Redirects unprefixed paths to /ar or /en
├── server/
│   ├── db/               # Prisma client and data access (Phase 03)
│   ├── services/         # Business logic, independent of UI (Phase 03+)
│   └── validators/       # Zod schemas for server-side validation (Phase 03+)
└── types/                # Shared TypeScript types

worker/                   # Standalone Node.js background worker (Phase 10)
docs/
├── PROJECT_CONTEXT.md    # Stable project summary, stack, decisions, status
├── architecture/         # System design
└── phases/               # Task status and notes per phase
```

Empty folders contain a `.gitkeep` so the structure is tracked until the
corresponding phase fills them.

## Add UI Components

Components are added as source code through the shadcn CLI and committed to the
repo:

```bash
npx shadcn@latest add card dialog table
```

Current configuration lives in `components.json` (style `base-nova`, Base UI,
neutral base color, CSS variables, Lucide icons, `@/*` import alias).

## Documentation

- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — project summary, stack,
  decisions, phase status, and open decisions.
- [docs/architecture/SYSTEM_DESIGN.md](docs/architecture/SYSTEM_DESIGN.md) —
  system overview and data flow.
- [docs/phases/PHASE_01.md](docs/phases/PHASE_01.md) — Phase 01 checklist and
  verification notes.
- [docs/phases/PHASE_02.md](docs/phases/PHASE_02.md) — Phase 02 UI foundation
  checklist, decisions, and verification notes.
- `Content_Hub_Development_Roadmap (1).md` — the source roadmap (kept untouched).

## Conventions

- Follow the roadmap phases in order; do not pull work from later phases into
  the current one.
- Never commit secrets, tokens, or `.env.local`.
- Never present mock data as real data.
- Validate all input on the server.
- Keep business logic and data access in `src/server/` — not in components.
- Update the relevant `docs/phases/PHASE_XX.md` when a task is completed.
