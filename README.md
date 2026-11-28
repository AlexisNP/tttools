# TTTools

Fantasy calendars for tabletop RPGs. A game master creates worlds, gives each one or more calendars with their own months, and fills them with events and categories. Published calendars can be browsed by anyone; drafts stay visible only to their GM.

The app is available in English and French.

Built with Nuxt 4, Supabase (auth, Postgres, row level security), Tailwind 4, shadcn-vue on Reka UI, Pinia and Nuxt Content (for the static pages).

## Requirements

- Node 24
- pnpm 11
- Docker

## Getting started

```bash
pnpm install
pnpm exec supabase start
```

The first `supabase start` pulls the images and takes a while. When it's done, it applies the migrations and the seed data.

Create a `.env` file at the root:

```bash
SUPABASE_URL=http://127.0.0.1:54421
SUPABASE_KEY=<PUBLISHABLE_KEY from `pnpm exec supabase status -o env`>
```

Then:

```bash
pnpm dev
```

The app runs on http://localhost:3000.

### Logging in locally

In dev, the user menu (bottom of the sidebar) has a "Log in with email" entry that sends a magic link. Nothing is actually emailed: open the link from Mailpit at http://127.0.0.1:54424. The first login creates the account.

Google login also works locally if you put `GOOGLE_AUTH_ID` and `GOOGLE_AUTH_SECRET` in `supabase/.env` and restart Supabase. The redirect URI to register on the Google side is `http://127.0.0.1:54421/auth/v1/callback`.

### Local services

The Supabase ports are moved to 544xx so they don't clash with other local Supabase projects.

| Service      | URL                                                     |
| ------------ | ------------------------------------------------------- |
| App          | http://localhost:3000                                   |
| Supabase API | http://127.0.0.1:54421                                  |
| Postgres     | postgresql://postgres:postgres@127.0.0.1:54422/postgres |
| Studio       | http://127.0.0.1:54423                                  |
| Mailpit      | http://127.0.0.1:54424                                  |

`pnpm exec supabase stop` shuts everything down and keeps the data.

## Scripts

| Command                       | What it does                                           |
| ----------------------------- | ------------------------------------------------------ |
| `pnpm dev`                    | Dev server                                             |
| `pnpm build`                  | Production build into `.output/`                       |
| `pnpm preview`                | Serves the production build                            |
| `pnpm typecheck`              | vue-tsc                                                |
| `pnpm lint` / `pnpm lint:fix` | ESLint                                                 |
| `pnpm lint:prettier`          | Prettier check (`pnpm exec prettier . --write` to fix) |

Prettier handles formatting (double quotes, no semicolons), ESLint only checks code quality.

## Tests

Vitest with `@nuxt/test-utils`, split the way the Nuxt docs recommend:

| Folder            | Runs in                     | Command          |
| ----------------- | --------------------------- | ---------------- |
| `test/unit/`      | Node, no Nuxt               | `pnpm test:unit` |
| `test/nuxt/`      | a Nuxt app (happy-dom)      | `pnpm test:nuxt` |
| `test/e2e/`       | production build + browser  | `pnpm test:e2e`  |
| `supabase/tests/` | Postgres (pgTAP), RLS rules | `pnpm test:db`   |

`pnpm test` runs unit and nuxt tests, which need nothing else running. `pnpm test:coverage` adds a coverage report in `coverage/`.

The e2e and database tests need the local Supabase stack (`pnpm exec supabase start`). The e2e suite builds the app once and serves it on port 3199; set `E2E_SKIP_BUILD=1` to reuse the last build, or `E2E_HOST=http://localhost:3000` to test a server you already have running. The browser is Playwright's Chromium, installed once with `pnpm exec playwright-core install chromium`.

`pnpm test:all` runs everything.

## Database

The schema lives in `supabase/migrations`, split by domain and applied in order:

```
01_base.sql             extensions, enum types
02_users_and_roles.sql  users, roles, permissions, the JWT role hook
03_worlds.sql           worlds, world players
04_calendars.sql        calendars, short ids, months
05_calendar_events.sql  events, event categories
06_characters.sql       characters, character categories
```

Each file holds its tables, RLS policies, triggers and functions. They're edited in place rather than appended to, so after changing one, rebuild the local database:

```bash
pnpm exec supabase db reset
```

This wipes the local data and replays the migrations and `supabase/seed.sql`. Calendar short ids are random, so the seed calendar gets a new URL after each reset; find it on the Explore page.

Production isn't linked to the CLI. Schema changes there are applied by hand from the SQL editor.

## Project layout

```
app/          Nuxt app (pages, components, Pinia stores, assets)
server/api/   API routes, all going through the Supabase client of the current user
shared/       Code used by both the app and the server (calendar date math)
models/       Shared types and Zod schemas
content/      Markdown for the static pages (legal notice), per locale
i18n/         Translations (en, fr)
supabase/     Local Supabase config, migrations and seed
```

## Notes

- Keep the project out of folders whose path contains parentheses, like `Projects (dev)`. Nuxt builds glob patterns from the absolute path, and the parentheses break auto-imports and the i18n module in confusing ways.
- `better-sqlite3` (used by Nuxt Content) is compiled from source on install, so building it needs Python and a C++ toolchain.
