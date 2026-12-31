# Content Hub

A personal dashboard for tracking social media performance and goals across
**YouTube**, **Instagram**, and **TikTok** — audience growth, views, measurable
goals, charts, and reports.

> **Status:** Phases 01–02 accepted; Phases 03–11 implemented and awaiting review.
> Connecting YouTube and Instagram (09) and automatic sync (10) are not yet
> verified with live accounts (see `docs/PLATFORM_SETUP.md`). No sample or mock data
> is shown anywhere.

## Tech Stack

| Technology | Version | Purpose |
| --- | --- | --- |
| [Next.js](https://nextjs.org) | 16.5.3 (App Router, Turbopack) | Application framework (UI + backend) |
| [React](https://react.dev) | 19.3.1 | UI library |
| [TypeScript](https://www.typescriptlang.org) | 5.x (strict) | Type safety |
| [Tailwind CSS](https://tailwindcss.com) | 4.x | Styling |
| [shadcn/ui](https://ui.shadcn.com) | 4.x (`base-nova`, Base UI) | UI components (source owned by this repo) |
| IBM Plex Sans Arabic / Sans / Mono | via `next/font/google` | UI fonts for Arabic, Latin, and mono labels |
| [Better Auth](https://www.better-auth.com) | 1.7.32 | Login-only authentication (sign-up disabled) |
| [PostgreSQL](https://www.postgresql.org) + [Prisma](https://www.prisma.io) | Prisma 7.10.1 (`@prisma/adapter-pg`) | Database, migrations, typed queries |
| [Zod](https://zod.dev) | 4.x | Server-side input validation |
| [ESLint](https://eslint.org) | 10.x (`eslint-config-next`) | Linting |

Planned for later phases (not installed yet): React Hook Form, Recharts, and a
standalone Node.js worker.

## Prerequisites

- **Node.js 22.9 or newer** (developed on Node 24)
- **npm** (the repo uses `package-lock.json`; do not mix package managers)
- **PostgreSQL** (running locally or reachable via `DATABASE_URL`)
- Git

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file and fill in the values
cp .env.example .env.local        # macOS / Linux / Git Bash
# Copy-Item .env.example .env.local   # PowerShell

# 3. Apply migrations and generate the Prisma client
npm run db:migrate
npm run db:generate

# 4. Create the single dashboard login account (public sign-up is disabled)
npm run auth:create-user -- you@example.com 'your-password' "Your Name"

# 5. Start the development server
npm run dev
```

Open <http://localhost:3000> — the proxy redirects `/` to `/ar` (Arabic, RTL by
default) or to `/en` (English, LTR) when the `NEXT_LOCALE=en` cookie is set.
Unauthenticated requests redirect to `/{locale}/login`. `.env.local` is
git-ignored and must never be committed; `.env.example` documents every key.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server (Turbopack) |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run worker` | Background worker: syncs connected accounts when due |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npm run db:migrate` | Apply pending Prisma migrations (`migrate deploy`) |
| `npm run db:dev` | Create/apply a migration in development (`migrate dev`) |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run auth:create-user` | Create/login-enable the owner account in `data/auth.db` |

## Architecture Decision

- **Next.js is the UI and the primary backend.** Pages, layouts, Server Actions,
  and Route Handlers live in the same Next.js application.
- **There is no separate Express server.**
- **Background work runs in an independent Node.js worker** (`worker/`), added
  in Phase 10 for scheduled sync jobs. It is not part of the Next.js request
  path and shares the same database.

More detail: [docs/architecture/SYSTEM_DESIGN.md](docs/architecture/SYSTEM_DESIGN.md).

## Backups

The export in Settings is a readable copy, not a backup. To back up everything:

```powershell
pg_dump --format=custom --file=content_hub.dump "<your DATABASE_URL without ?schema=public>"
```

Restore into an empty database with `pg_restore --dbname="<database URL>" content_hub.dump`.
`pg_dump` comes with PostgreSQL; on Windows, run it from PostgreSQL's `bin` folder if
the command is not found.

Then stop the app and copy the whole `data` folder (your login; recent changes can sit
in `auth.db-wal`, not only in `auth.db`) and `.env.local`. Without the same
`TOKEN_ENCRYPTION_KEY`, connected accounts must be connected again. These files hold
private data, so store them safely.

## Routes & Interface

| Route | Section | Current content |
| --- | --- | --- |
| `/ar`, `/en` | Overview | Summary of accounts, goals, and achievements (Phase 07) |
| `/ar/platforms`, `/en/platforms` | Platforms | Real accounts for YouTube / Instagram / TikTok: add, edit, pause/resume, delete with confirmation; manual/unconnected status |
| `/ar/platforms/{youtube,instagram,tiktok}`, `/en/...` | Platform detail | Same management controls scoped to one platform |
| `/ar/goals`, `/en/goals` | Goals | Goals management and tracking (Phases 05–06) |
| `/ar/analytics`, `/en/analytics` | Analytics | Audience, views, and goal progress charts (Phase 08) |
| `/ar/settings`, `/en/settings` | Settings | Sync, accounts, dashboard preferences, export (Phase 11) |
| `/ar/login`, `/en/login` | Sign in | Login-only Better Auth form (no public sign-up) |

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
│   ├── shared/           # Reusable app components (SignalMark, filters…)
│   └── platforms/        # Platforms manager, streamed data region, skeleton
├── hooks/                # Client-side React hooks (use-mobile, use-mounted)
├── i18n/                 # Locale config, typed dictionaries, dictionary loader
├── lib/                  # Helpers: cn, dates, errors, prisma re-export
├── proxy.ts              # Locale redirects + Better Auth session guard
├── server/
│   ├── actions/          # Session-checked Server Actions
│   ├── db/               # Prisma 7 client (PrismaPg adapter)
│   ├── services/         # Business logic, independent of UI and HTTP
│   └── validators/       # Zod schemas for server-side validation
└── types/                # Shared TypeScript types

prisma/                   # Schema and SQL migrations
scripts/                  # auth:create-user CLI
worker/                   # Background sync worker (npm run worker)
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
- [docs/phases/PHASE_03.md](docs/phases/PHASE_03.md) — Phase 03 database/backend
  checklist, decisions, and verification notes.
- [docs/phases/PHASE_04.md](docs/phases/PHASE_04.md) — Phase 04 platforms
  management checklist, decisions, and verification notes.
- `Content_Hub_Development_Roadmap (1).md` — the source roadmap (kept untouched).

## Conventions

- Follow the roadmap phases in order; do not pull work from later phases into
  the current one.
- Never commit secrets, tokens, or `.env.local`.
- Never present mock data as real data.
- Validate all input on the server.
- Keep business logic and data access in `src/server/` — not in components.
- Update the relevant `docs/phases/PHASE_XX.md` when a task is completed.
