# TTTools

Calendars for tabletop RPG worlds, at [ttt.alexcreates.fr](https://ttt.alexcreates.fr).

A game master creates a world and gives it calendars of its own: months of any length, weeks of any number of days, leap years, seasons, eras and moons with their phases. They fill them with events, repeated or not, sorted by category. Anyone with the link can open a public calendar. Its game master can also list it on Explore. Only the game master sees a private calendar.

The app is in English and French. It is a personal project, built and run by one person:

- **App:** Nuxt 4, Tailwind 4, shadcn-vue on Reka UI, Pinia, and Nuxt Content for the static pages.
- **Data:** Supabase (sign-in, Postgres, storage, live updates). Row level security in the database decides who may read and write what.
- **Moderation:** reports, bans and a dashboard for moderators, in [a Nuxt layer of its own](layers/moderation).
- **Tests:** unit, component, end-to-end and database tests, [run at every push to `dev` and `main`](#continuous-integration).
- **Production:** self-hosted. A push to `main` [goes online](#production) once every test has passed.

## Requirements

- Node 24
- pnpm 11
- Docker

## Getting started

```bash
pnpm install
pnpm exec supabase start
```

The first `supabase start` pulls the images and takes a while. When it's done, it applies the migrations and the seed data: a public "Demo world" with five ready-made calendars.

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

### Giving someone the moderator role

The moderation pages are at `/admin`, for the `moderator`, `admin` and `sa` roles; anyone else gets a 404. A role is set in SQL, in Studio:

```sql
update public.user_roles set role = 'moderator'
where user_id = (select id from auth.users where email = 'someone@example.com');
```

The role is in the session's token, so they have to sign out and in again. To take it back, set the role to `user`: it can keep working for up to an hour, until their token expires.

Nobody decides about their own account: when a moderator's or an admin's account is reported, someone else with one of these roles has to close the report.

Bans depend on the role:

- a `moderator` can ban an account for 90 days at most, and change or lift a ban that has an end date;
- an `admin` or `sa` can also ban for good, and change or lift those bans.

An account with one of these roles cannot be banned. Giving a role to a banned account does not end its ban: someone else with one of these roles has to lift it, from the account's page in the dashboard.

To change the 90 days, change `max_ban_days()` with a new migration and `BAN_DAYS_MAX` in `models/Moderation.ts` together. `BAN_DAYS`, next to it, lists the durations the form offers.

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
| `pnpm seed:build`             | Writes `supabase/seed.sql` again from the templates    |
| `pnpm previews:build`         | Saves the link preview pictures again from the kit     |

Prettier handles formatting (double quotes, no semicolons), ESLint only checks code quality.

## Tests

Vitest with `@nuxt/test-utils`, split the way the Nuxt docs recommend:

| Folder            | Runs in                     | Command          |
| ----------------- | --------------------------- | ---------------- |
| `test/unit/`      | Node, no Nuxt               | `pnpm test:unit` |
| `test/nuxt/`      | a Nuxt app (happy-dom)      | `pnpm test:nuxt` |
| `test/e2e/`       | production build + browser  | `pnpm test:e2e`  |
| `supabase/tests/` | Postgres (pgTAP), RLS rules | `pnpm test:db`   |
| `test/perf/`      | same as e2e, slowed down    | `pnpm test:perf` |

`pnpm test` runs unit and nuxt tests, which need nothing else running. `pnpm test:coverage` adds a coverage report in `coverage/`.

The e2e tests (`test/e2e/`) and the component tests (`test/nuxt/components/`) are sorted into the same folders, by area. A folder runs alone with `npx vitest run --project e2e test/e2e/<folder>`, or `--project nuxt test/nuxt/components/<folder>`:

| Folder        | What it covers                                                                      |
| ------------- | ----------------------------------------------------------------------------------- |
| `account/`    | signing in, account settings, public profiles                                       |
| `api/`        | the API routes, called without a browser (e2e only)                                 |
| `calendar/`   | calendar pages and forms: eras, moons, seasons, weeks, templates…                   |
| `events/`     | events in a calendar: details, dragging, repeats, several months                    |
| `moderation/` | reports, the moderation dashboard, account bans                                     |
| `site/`       | navigation, public pages, shared UI pieces, the design kit, accessibility, drawings |
| `world/`      | world pages, their form and banner                                                  |

The e2e and database tests need the local Supabase stack (`pnpm exec supabase start`). The e2e suite builds the app once and serves it on port 3199; set `E2E_SKIP_BUILD=1` to reuse the last build, or `E2E_HOST=http://localhost:3000` to test a server you already have running. The browser is Playwright's Chromium, installed once with `pnpm exec playwright-core install chromium`.

`pnpm test:all` runs everything, except `pnpm test:perf`: it checks nothing, it measures how long the calendar takes to change month or view and to load, on a computer four times slower, and prints the milliseconds (also kept in `.perf/results.json`).

## Continuous integration

`.github/workflows/ci.yml` runs on GitHub at every push to `dev` or `main`. Other branches run nothing: test them locally before merging.

| Job        | Branches      | What it runs                                                      |
| ---------- | ------------- | ----------------------------------------------------------------- |
| `checks`   | `dev`, `main` | the migration guard, ESLint, Prettier, types, unit and nuxt tests |
| `database` | `dev`, `main` | the migrations, the seed and the pgTAP tests                      |
| `e2e`      | `dev`, `main` | the e2e suite, split in three, each part with its own Supabase    |
| `image`    | `dev`, `main` | both Docker images, run together on an empty database             |
| `deploy`   | `main`        | puts the commit online, once every other job is green             |

`database`, `e2e` and `image` run on Postgres 17, like production, while the local database is on Postgres 15. A newer push to `dev` cancels its previous run; on `main`, a run in progress always finishes.

The migration guard fails when `dev` changes, renames or deletes a migration that is already on `main`: production has run it, so the change would never reach it. Write a new migration instead.

On `main`, `image` pushes the two images it has just tested to `ghcr.io/alexisnp/tttools`, named after the commit. `deploy` then connects to the server and asks for that commit. The server does the rest: backup, migration, start, and return to the previous version if the new one does not answer.

To go back to the previous version by hand, run the **Rollback** workflow (Actions, Rollback, Run workflow). It needs no build and no test. The database stays as it is.

Both use the secrets of the `production` environment, which only `main` may read: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_PORT` and `DEPLOY_KNOWN_HOSTS`. The key can do nothing on the server but deploy and roll back.

## Docker

The `Dockerfile` makes two images: `app`, the built site, and `migrate`, which applies the migrations to the database it is given. To try the app's image on the local Supabase, with the addresses in `.env`:

```bash
docker compose up --build --wait   # http://localhost:3000, or another port with PORT=3001
docker compose down
```

The site reads its settings when it starts, so the same image runs anywhere:

| Variable                   | What it is                                                           |
| -------------------------- | -------------------------------------------------------------------- |
| `NUXT_PUBLIC_SITE_URL`     | The site's address                                                   |
| `NUXT_PUBLIC_INDEXABLE`    | `true` lets search engines list the public pages; off by default     |
| `NUXT_PUBLIC_SUPABASE_URL` | Supabase's address, which both the server and the browser must reach |
| `NUXT_PUBLIC_SUPABASE_KEY` | Supabase's publishable key                                           |

`/api/health` reads the database as a visitor would. It answers 200 with the commit the image was built from, or 500 when Supabase does not answer or refuses.

`migrate` only runs when asked by name (`docker compose run --rm --build migrate`), on the database in `DATABASE_URL`. For the local database, use `supabase db push` instead. The image leaves out the seed.

`compose.yml` uses the host's network, which needs Linux. It is for trying the images, not for the server.

## Production

The site and its Supabase run on one server. What is specific to that server (nginx, backups, keys, how to restore or open Studio) is documented in a separate, private repository.

### An update

Work on `dev`. When it is green on GitHub:

```bash
git switch main && git merge --ff-only dev && git push
git switch dev
```

Everything is tested again on `main`, then deployed. The site is cut for a few seconds. If a step fails, the version online stays or comes back by itself, and the `deploy` job says which step it was.

### A hotfix

1. Is the site broken right now? Run the **Rollback** workflow first, then fix calmly.
2. `git switch -c hotfix/<name> main`, fix it, and run `pnpm test:all` locally: GitHub tests nothing on this branch.
3. `git switch main && git merge --ff-only hotfix/<name> && git push`: it is tested on `main`, then deployed if everything is green.
4. `git switch dev && git merge main && git push`, at once. Otherwise the next release can't be merged into `main`.

### A database change

Each change is a new migration, which must work with the version already online: see [Database](#database).

A rollback does not undo a migration. Only restoring a backup does, and what people wrote since that backup is lost.

### Every month

- Update Supabase on the server, after a backup.
- When its Postgres changes to a new major version, change `major_version` in `.github/workflows/ci.yml` too.
- Update the packages on `dev`, like any other change.

### Changing the domain

1. DNS and certificates for the two new names, the site's and the API's.
2. On the server, the addresses in Supabase's `.env` and in the app's.
3. In Google Cloud, the origin and the redirect address of the sign-in client.
4. Restart both, and check the sign-in. Everyone has to sign in again.
5. Keep the old name redirecting to the new one.

## Design kit

`/kit` shows every UI component the app uses, with its variants and states, on one page. It
exists only in `pnpm dev`, or in a build made with `DESIGN_KIT=1` (the e2e suite builds that
way, so never deploy an `.output/` left by it). A plain `pnpm build` leaves it out.

- **Modes:** Both (light page, dark copy beside it), Light or Dark, from the top bar or
  `?mode=both|light|dark`. The kit forces its mode without changing your own preference.
- **Forced states:** the hover, focus and active columns copy the app's own CSS rules onto
  those cells, so a change to a component's style shows in every state at once.
- **Theme editor** (the Theme button): edit the colour tokens per mode, the radius and the font,
  and see the page change live. Edits stay in this browser; Copy CSS gives the `:root` and
  `.dark` blocks to paste into `app/assets/theme.css`.
- **Known issues:** a warning icon marks the specimens that fail an accessibility rule today.
  `app/kit/incoherences.ts` lists them, with the other incoherences the kit shows.

`test/e2e/site/designKit.browser.spec.ts` checks that the kit loads, its forced states and modes,
and runs axe on it. To take full-page screenshots (1440 and 375 px wide, in each mode) into
`.kit-screenshots/<label>/`:

```bash
KIT_SCREENSHOTS=<label> npx vitest run --project e2e test/e2e/site/designKit.browser.spec.ts
```

## Database

The schema lives in `supabase/migrations`, split by domain and applied in order:

```
01_base.sql             extensions, enum types
02_users_and_roles.sql  users, public profiles, roles, permissions, the JWT role hook, account bans
03_worlds.sql           worlds, world players
04_calendars.sql        calendars, short ids, months
05_calendar_events.sql  events, event categories
06_characters.sql       characters, character categories
07_moderation.sql       who moderates, hidden content, reports, bans, moderation history
08_accounts.sql         data export, erasing closed accounts and their banner files
```

Each of these files holds its tables, RLS policies, triggers and functions. They are the starting point, and never change: a database runs each migration once, so an edit would not reach the databases that already have it. Every later change is a new file:

```bash
pnpm exec supabase migration new add_something   # creates an empty, dated file to fill in
pnpm exec supabase db push --dry-run             # shows what would run on the local database
pnpm exec supabase db push                       # runs it
```

Production runs the same files, just before the new version of the app starts. The version already online keeps running meanwhile, and comes back if the new one fails, so a migration must work with both. To rename or remove a column, add the new one, release, move the code to it, release, and only then drop the old one.

To start over with an empty local database, `pnpm exec supabase db reset` **wipes the local data**, then replays the migrations and `supabase/seed.sql`. Calendar short ids are random, so the seed calendars get new URLs.

`supabase/seed.sql` is generated from the calendar templates (`shared/utils/calendar/templates/`) by `scripts/seedSql.ts`: never edit it by hand. After a change to a template, run `pnpm seed:build`; a unit test fails until you do. The seed is for local databases and CI only: `supabase db push` leaves it out unless it is given `--include-seed`, which must never be used on production.

`01_base.sql` starts by giving the API's roles access to every table, and row level security then decides what each person may read or write. Self-hosted Supabase removes that access by default. A new table therefore needs `enable row level security` and its policies in the migration that creates it, or anyone can read and change it.

`public.users.username` is the person's e-mail address: only moderators and the person may read it. What everyone sees is `public.profiles.name`, the public name people choose at `/my/account`. A profile is public once it has a name, or a published world that no moderator hid, and until the account is closed. A banned account has none.

The `private` schema holds the functions that say whether an account is banned or has a role. The policies use them, but the API must never expose them: keep `private` out of `schemas` in `supabase/config.toml`.

## Rules of the site

The `/rules` page is `content/sections/{en,fr}/rules.md`: edit both languages. The reasons people choose from in a report follow these rules. To add one:

- `REASON_GROUPS` in `models/Moderation.ts` puts it in a group;
- `report.reasons` and `report.reasonsInline` in `i18n/i18n.config.ts` name it, in both languages;
- a new migration adds it to the `report_reason` type.

## Erasing accounts

People close their account at `/my/account`. Their content is hidden at once, and everything is erased 14 days later, unless they restore the account. Three `pg_cron` jobs in the database do the erasing, every hour:

- `purge-closed-accounts` deletes the accounts that are due, with all their content.
- `purge-orphaned-banners` deletes the banner files of worlds that no longer exist, and `purge-orphaned-portraits` the portrait files of characters that no longer exist. Both use the Storage API, and read its address and secret key from Supabase Vault.

### Setting up the Vault secrets

The last two jobs, and `test/e2e/api/apiAccount.spec.ts`, fail without them. Locally, run this once, and again after a `db reset`:

```bash
KEY=$(pnpm exec supabase status -o env 2>/dev/null | sed -n 's/^SECRET_KEY="\(.*\)"/\1/p')
docker exec -i supabase_db_leim-tools psql -U postgres -d postgres -q -v key="$KEY" >/dev/null <<'SQL'
delete from vault.secrets where name in ('project_url', 'secret_key');
select vault.create_secret('http://kong:8000', 'project_url');
select vault.create_secret(:'key', 'secret_key');
SQL
```

On a server, create the same two secrets with that server's own key. `project_url` is the address of the Supabase API as seen from the database container. The key gets past every access rule, so it belongs in the Vault only: never in the app or its `.env`.

### What a server needs

- `pg_cron` and `pg_net` in `shared_preload_libraries`, as in Supabase's own Postgres image.
- The three jobs in the list, and no failed run:

  ```sql
  select jobname, schedule, active from cron.job;
  select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
  ```

- No row here. A row is an account that should have been erased and was not:

  ```sql
  select user_id, due_at from public.account_deletions where due_at < now() - interval '1 day';
  ```

- Only status 200 here, once a banner or a portrait has been erased. The answers are kept for a few hours:

  ```sql
  select status_code, error_msg, created from net._http_response order by created desc limit 10;
  ```

### What the privacy policy promises

`content/sections/{en,fr}/privacy.md` states these, so the server has to do them:

- **Backups** are encrypted, deleted after 14 days with their copies, and stay in the European Union.
- **Logs that hold IP addresses** are deleted after 30 days: the web server's, and those of the Supabase containers. Docker's own log rotation goes by size, not by age, so it is not enough alone.
- **OVH** hosts the data, in the European Union, under its data processing agreement.

The sign-in history in `auth.audit_log_entries` is not one of these logs: it is kept as long as the account, and erased with it.

### After restoring a backup

- Accounts that were already erased come back, and the hourly job erases them again. This works because an account closes 14 days before it is erased, so a backup of 14 days or less already holds its closing date. **Do not keep backups longer than an account stays closed.**
- Accounts closed after the backup was made come back open. If the old database can still be read, copy its `public.account_deletions` rows before switching over.
- Check that the three jobs and both Vault secrets are still there.

### Changing the 14 days

Change `account_deletion_days()` with a new migration. The account page follows by itself. The number is also written in the privacy policy and the terms (`content/sections/`), in both languages. Accounts that are already closed keep their date.

## Project layout

```
app/          Nuxt app (pages, components, Pinia stores, assets)
server/api/   API routes, all going through the Supabase client of the current user
shared/       Code used by both the app and the server (calendar date math)
models/       Shared types and Zod schemas
layers/       Nuxt layers: moderation (the /admin pages, reports, owners' notices)
content/      Markdown for the static pages (legal notice, privacy policy, rules), per locale
i18n/         Translations (en, fr)
supabase/     Local Supabase config, migrations and seed
```

## Notes

- Keep the project out of folders whose path contains parentheses, like `Projects (dev)`. Nuxt builds glob patterns from the absolute path, and the parentheses break auto-imports and the i18n module in confusing ways.
- `better-sqlite3` (used by Nuxt Content) is compiled from source on install, so building it needs Python and a C++ toolchain.
