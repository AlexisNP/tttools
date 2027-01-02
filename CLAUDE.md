# CLAUDE.md

Working rules for this repo (Nuxt 4, Supabase, Vitest, pgTAP). The user commits; Claude plans,
codes one step at a time, and reports.

## Workflow

- **Plan before code.** For a feature, read the code involved, then draft numbered steps and
  list the design decisions, each with a recommendation. Write no code until the user answers and
  asks for a step.
- **One step per request.** "Next step" means exactly the next step of the agreed plan. Don't do
  later steps' work early; note it for its step instead.
- **Never commit.** End every step with a suggested commit message: short, lowercase,
  conventional (`feat: categories in api`, `fix: …`, `test: …`, `chore: …`). Leave changes
  unstaged, deletions included (`git rm`, then `git reset`).
- **Usual step order:** model → database → API → store and views → form helpers and inputs →
  form tabs → UI entry points → cleanup, i18n and e2e. Test each layer before the next builds on
  it.
- **Report each step** with: what changed (file links), decisions made along the way, deviations
  from the plan, test results, anything production still needs, then the commit message.
- If a later step shows an earlier one was wrong, fix it in the current step and say so.

## Code conventions

- **Models** (`models/*.ts`, no imports from `shared/utils`): a zod schema, limits as exported
  constants (`ERA_MAX`, `CATEGORY_NAME_MAX`…), and an `*Issues()` function returning
  `{ code, <index>, field }`. The request schema (`postCalendarSchema`), the API and the forms
  all use that function.
- **Calendar date math** lives in `shared/utils/calendar/` (import from `#shared/utils/calendar`).
- **Calendar store:** `useCalendar` (`app/stores/CalendarStore.ts`) only composes the setup
  functions in `app/stores/calendar/` (structure, eras, seasons, display, dates, view, events,
  eventEditing, dialogs) and fills them in `setActiveCalendar`. New store code goes in the part it
  belongs to, whose argument is typed as `Pick<…>` of the parts it reads.
- **Layers:** the moderation feature's pages, endpoints, middleware, composables, components
  and form helpers live in `layers/moderation/` (alias `#layers/moderation`). Models,
  migrations, i18n, kit sections and tests stay in the root. The root overrides a layer file of
  the same name, so layer files are prefixed `Moderation` or sit under a `moderation/` folder.
  Inside the layer, `~/` and `@/` point at the root app: import the layer's own files
  relatively or with `#layers/moderation`.
- **App utils** (`app/utils/`): a file goes in the folder of the feature it serves (`account`,
  `calendar`, `category`, `character`, `events`, `site`), or in `text`, `errors` or `browser` when it serves
  several. Those three never import from a feature folder. No `common/` or `misc/`. Every folder is
  auto-imported (`imports.dirs` in `nuxt.config.ts`), so an exported name must be unique across all
  of them. Specs follow the same folders in `test/unit/utils/`.
- **Server utils** (`server/utils/`): the same rule, with `account`, `calendar`, `category`,
  `character`, `site` and `world` for features, `request` and `storage` for what several use. Nitro auto-imports every
  folder. Specs follow the same folders in `test/unit/server/`.
- **Forms:** helpers in `app/utils/<feature>/<thing>Form.ts` (`toForm*`, `to*`, `isValidForm*`,
  `areValidForm*`). List inputs (eras, seasons, moons, categories) use
  `CalendarInputAccordionList`: it owns the "New …" field, the items' keys, headers and open
  state; the input passes `create`, `nameInvalid` and its i18n prefix, and puts each item's
  options in the slot.
- **Calendar edit form:** a field the calendar was loaded without has no tab and is left out of
  the body, so the API keeps the stored value.
- **API errors:** build them with the helpers in `server/utils/request/apiErrors.ts`, never with
  `createError` in a handler. Validation errors are 401 with `data.errors[{ path, code, message }]`,
  in French: `validBody` reads and checks a body against its schema, `validParams` route params
  (with `idParamsSchema` for a numeric id), `schemaIssues` passed to `validationError` for a bad
  query, `validationError(issues, message)` for other checks.
  A caller who may not use a route (signed out, not a moderator) gets 403 `forbiddenError`.
  Other errors are 500 (`unknownError`, with a message when it says more). Select columns through
  shared constants (`MONTH_FIELDS`, `EVENT_FIELDS`, `CATEGORY_FIELDS`).
- **Supabase:**
  - **Never edit an existing migration** (`01_base` … `08_accounts` included): a database runs each
    file once, so an edit never reaches those that already have it. Each schema change is a new file:
    `pnpm exec supabase migration new <name>`.
  - Apply it locally with `pnpm exec supabase db push --dry-run`, then without `--dry-run`. Both
    target the local database by default. Production gets the same file when it deploys.
  - A migration must work with the app version already online, which keeps running while it applies,
    and comes back if the deploy fails: add first, remove or rename in a later release.
  - Signed-in people can only write the columns granted to them (`20261224183224_column_grants`): a
    new column the app writes as the user needs its own `grant insert (…), update (…)` in its
    migration, or saving fails with `permission denied for table`.
  - Prove a migration on a throwaway database before the local one: a mistake already applied there
    needs another migration to undo.
  - **Never `supabase db reset`**: the local database holds the user's hand-edited data.
  - Database functions are `security invoker`, so RLS decides who may write. RLS policy
    subqueries also go through the RLS of the tables they read.
- **Account bans:** a banned account's content is hidden from others and it can post
  nothing. **Any new content type, or one that gets its first pages or write routes (characters,
  for instance), must be covered too:**
  - the restrictive policy "Banned accounts cannot post" on each of its tables;
  - a public read policy that goes through `worlds` under RLS, or tests
    `private.is_account_banned`;
  - `postingClient` first in its create and edit routes: it refuses the signed out and the banned,
    and gives the client (deleting stays allowed);
  - `tellIfBanned` (`useAccountBan`) first on a failed save, in each form that writes;
  - `owner_banned` left out of the public lists moderators see (Explore), and the content listed
    on the account's page in the dashboard;
  - its cases in the ban tests (pgTAP and API).
- **i18n:** every key in both English and French (`i18n/i18n.config.ts`). In French, a hidden
  event or category is "privé(e)".
- **Interface text:** after front-end work, run the `unslop` skill on every text people read that you
  added or changed (i18n values in both languages, labels, toasts, `content/` pages), before the
  tests. It is not in the listed skills: read `.claude/skills/unslop/SKILL.md` and apply it.
- **UI:**
  - `data-testid` on what tests target, `aria-label` on icon-only buttons.
  - Must work at 375px wide.
  - Accent colours follow `app/lib/interactive.ts`.
  - A new reusable UI component, variant, state or style goes into the design kit
    (`app/kit/sections/`); `/kit` in dev. A feature's own components (the moderation
    dialog, dashboard pieces) do not.
  - Icons come from `@phosphor-icons/vue`. Lucide is not installed, though `components.json` still
    names it: swap the icons of shadcn-vue components the CLI adds.
  - The event tile component is `CalendarEvent` in `#components`; import it renamed, its name
    clashes with the model type.
- **Comments:** Ask before adding ANY comment about a feature. Comments are not maintainable in the long run and serve as justification for non-repeatable behaviour.
- **Formatting:** Prettier owns it. Run it on the files you changed only, never on whole
  folders, which reformats untouched files.

## Checks before reporting a step

- `pnpm test --maxWorkers=3` (unit + Nuxt). The default worker count times out when the
  machine is busy. `npx vitest run` alone also runs every e2e test (about 7 minutes).
- The e2e tests the step touches: `npx vitest run --project e2e <files>`
  (`E2E_HOST=http://localhost:3000` to reuse a running server, `E2E_SKIP_BUILD=1` to reuse
  `.output/`).
- `pnpm test:db` (pgTAP) when the database changed.
- `npx nuxi typecheck`, `npx eslint --quiet .` and `pnpm lint:prettier`: all three pass on the whole repo, and must
  stay that way.
- In Vitest output, look for "Errors" as well as the "Tests" line: unhandled errors don't fail
  the count.
- **UI changes:** check in a real browser with a temporary `test/e2e/zzTmp*.browser.spec.ts`
  that takes screenshots at 1440px and 375px into the scratchpad. Delete it afterwards.

## Things to remember

- Local Supabase runs on ports 54420–54429 (API 54421, DB 54422, Studio 54423).
- The repo path must not contain glob characters such as parentheses: they break Nuxt
  auto-imports and i18n.
- Production is online at https://ttt.alexcreates.fr. Each merge to `main` deploys it
  and applies the new migrations.
