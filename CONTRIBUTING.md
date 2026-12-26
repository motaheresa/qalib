# Contributing to Qalib

Thanks for helping. This guide covers how work moves from a task to `main`, and how to set up the repo locally. By contributing, you agree that your work is released under the project's [AGPL-3.0 license](LICENSE).

## Workflow

Every change follows the same path:

1. **Jira task.** Each change has a Jira task with a key like `QAL-12`. Below, `QAL-<n>` stands for that key.
2. **Branch.** Create a branch from an up-to-date `main`, named `QAL-<n>-short-name`:

   ```sh
   git switch main
   git pull --ff-only
   git switch -c QAL-12-pdf-export
   ```

3. **Commits.** Keep commits small and focused. Every commit message starts with the key:

   ```text
   QAL-12: Add PDF export endpoint
   ```

4. **Pull request.** Open a PR to `main` and fill in every section of the PR template. Start the PR title with the key too: `QAL-12: PDF export`.
5. **Review.** Address the review comments in new commits on the same branch.
6. **Squash merge.** The PR is merged with squash. The PR title and description become the single commit on `main`, so keep them accurate. The branch is deleted after the merge.

The Jira key in the branch name, the commits and the PR title links the work to its Jira task.

## `main` is protected

- No direct pushes. Every change goes through a pull request.
- No force pushes, and the branch can't be deleted.

## Architecture decisions

Decisions about how Qalib is built (the stack, the process model, boundaries, how errors or migrations work, …) are recorded as ADRs in [`docs/adr/`](docs/adr/README.md), which explains the rules and lists them all.

- **When**: your change makes such a decision, or changes one. Most changes don't: a feature that follows the existing decisions needs no ADR.
- **How**: copy [`docs/adr/template.md`](docs/adr/template.md) to the next number (`docs/adr/NNNN-kebab-title.md`), fill it in, and add its row to the index in `docs/adr/README.md`. A test checks that the index matches the files.
- **Changing a decision**: write a new ADR, and set the old one's status to `Superseded by NNNN`. A merged ADR is otherwise never edited.
- The ADR goes in the same PR as the change, and the PR template has a checkbox for it.

## Local setup

1. **Node.** Use the version in [`.nvmrc`](.nvmrc):

   ```sh
   nvm install
   nvm use
   ```

   nvm-windows doesn't read `.nvmrc`, so pass the version yourself: `nvm install <version>`, then `nvm use <version>`.

2. **pnpm.** Install pnpm. The repo pins its version in the `packageManager` field of `package.json`, and pnpm switches to that version on its own.
3. **Environment.** Copy the server's example env file to `.env` (`.env` is never committed):

   ```sh
   cp apps/server/.env.example apps/server/.env
   ```

   This works in bash and PowerShell. In cmd, use `copy apps\server\.env.example apps\server\.env`. The example sets `NODE_ENV=development`. Without a `.env`, the server runs with its defaults, which include `NODE_ENV=production`.

4. **PostgreSQL 17.** Development runs natively: install PostgreSQL 17 on your machine (Docker is for distribution and deploy, see `docs/adr/0015-docker-for-distribution-and-deploy.md`). Create these yourself, with pgAdmin or `psql`. The project has no script that creates them for development.
   - **A development database**, e.g. `qalib_dev`. Its URL goes in `DATABASE_URL`.
   - **A test database**, e.g. `qalib_test`, used only by the tests. Its URL goes in `TEST_DATABASE_URL`. The tests create and drop their own schemas there, so never point it at a database whose data you need. Without it, `pnpm test` stops with an error.
   - **Users.** The simplest setup is one user that owns both databases. That user can do everything the app and the migrations need.
   - **Optional: separate users**, closer to production:
     - **A DDL user** for migrations (`MIGRATIONS_DATABASE_URL`). It needs to connect to the database and to create schemas in it (the migration runner keeps its records in a `drizzle` schema), and to create and change tables in the app's schemas. Making it the owner of the database is the simplest way to give it all of that.
     - **A DML user** for the app (`DATABASE_URL`). It needs to connect, to use the app's schemas, and to read, insert, update and delete rows in their tables, and to use their sequences. It must not be able to create or change tables. Set default privileges for the DDL user, so tables it creates later are granted to the DML user automatically. It also needs to read the migrations table, which the server checks at startup (the grants are in `docs/database.md`).

   `docs/database.md` explains the connection settings, how many connections to allow, and SSL.

5. **Install and check.** From the repo root:

   ```sh
   pnpm install
   pnpm build
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm format:check
   ```

   All of them must pass before you open a PR. `pnpm format` fixes formatting.

6. **Apply the migrations.** The server never applies them itself: it refuses to start while any are pending, and prints the command. After the build, and again after every pull that brings new migrations:

   ```sh
   pnpm --filter @qalib/server db:migrate
   ```

7. **Run the apps.** `pnpm dev` at the repo root runs everything: the server's two roles and the web app.
   - The server runs one process per role (`web` and `worker`) on <http://localhost:3000>. From `apps/server`, `pnpm dev` runs both, and `pnpm dev:web` or `pnpm dev:worker` runs a single role. Both read the same `.env`; the `ROLE` set by the script wins over `.env`.
   - The web app runs on <http://localhost:3001>, for example <http://localhost:3001/ar/status>. It needs no env file: `API_INTERNAL_URL` defaults to the server at `http://127.0.0.1:3000`. To change it, copy `apps/web/.env.example` to `apps/web/.env.local`. In dev, the web app also forwards `/api` to the server, the way nginx does in production.

## Module boundaries

The server is split into feature modules under `apps/server/src/modules/<name>/`. Their boundaries are checked by [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) as part of `pnpm lint`. All architecture rules live in one file, [`packages/config/dependency-cruiser.mjs`](packages/config/dependency-cruiser.mjs). ESLint only checks code style.

**A module's `index.ts` is its public API.** It re-exports only the Nest module, the one service other modules may use, and public types:

```ts
// apps/server/src/modules/files/index.ts
export { FilesModule } from "./files.module.js";
export { FilesService } from "./files.service.js";
export type { FileRef } from "./files.types.js";
```

The Nest module's `exports` lists only that service.

**Other code imports a module only from its `index.ts`:**

```ts
// apps/server/src/modules/templates/templates.service.ts

// Good: through the public API
import { FilesService } from "../files/index.js";

// Bad: a file inside another module (fails `module-public-api`)
import { FilesService } from "../files/files.service.js";

// Bad: another module's table (fails `module-tables-private`)
import { files } from "../files/files.schema.js";
```

The rules:

- Import another module only from its `index.ts` (`module-public-api`, and `outside-modules-use-index` for `app.module.ts` and other code outside `src/modules`).
- `index.ts` re-exports only from `<name>.module.ts`, `<name>.service.ts` and `*.types.ts` (`module-index-exports`).
- Tables are private. Never import another module's `*.schema.ts` (`module-tables-private`). Get that data through the owning module's service. Raw SQL on another module's tables can't be caught by a tool, so reviews check it.
- No dependency cycles between modules (`no-module-cycles`). If two modules need each other, move the shared piece into `src/common`, or make the dependency go one way.
- `src/common` never imports from `src/modules` (`common-not-to-modules`).
- `main.ts` statically imports only the env loader and telemetry (`main-imports-only-bootstrap`).
- `packages/contracts` imports no Node built-ins and no `@nestjs/*`, because the browser uses it too (`contracts-no-node-builtins`, `contracts-no-nestjs`).
- In the web app, each feature in `apps/web/src/features/<name>/` has an `index.ts` too. Other code imports a feature only from `@/features/<name>` (`feature-public-api`, and `outside-features-use-index` for routes and `src/i18n`). `src/shared` never imports `src/features` (`shared-not-to-features`).

A failing rule prints its name, the import that broke it, and what to do instead. Each rule has a failing and a passing example in `packages/config/test/fixtures/architecture/`. If you change a rule, update its fixtures. To see how the server's modules depend on each other, print a Mermaid graph (GitHub renders it in a PR or issue):

```sh
pnpm --filter @qalib/server deps:graph
```

## Web app

The web app (`apps/web`) is Next.js, and only UI: its data comes from the Nest API. Arabic is a first-class language, so every page works in Arabic (right to left) and English (left to right). Every route has a locale prefix, `/ar/...` or `/en/...`. A path without one redirects: to the language the user picked (a cookie), else the browser's language, else English.

### Adding a translation

Each feature keeps its texts in `src/features/<name>/messages/en.json` and `ar.json`, under the feature's namespace (for example `SystemStatus`).

1. Add the key to **both** files. If it's missing from one of them, `pnpm typecheck` fails, and so does a typo in a key you use.
2. Use it with `useTranslations("<Namespace>")` in a component, or `await getTranslations("<Namespace>")` in an async server component.
3. Messages use the ICU format. Counts need `plural`, because Arabic has six plural forms:

   ```json
   "files": "{count, plural, zero {لا ملفات} one {ملف واحد} two {ملفان} few {# ملفات} many {# ملفًا} other {# ملف}}"
   ```

A new feature adds its messages to `src/i18n/messages.ts`.

### Right to left

Use logical Tailwind classes, which flip with the text direction. Lint fails on physical ones (`qalib/no-physical-tailwind-classes`), and `pnpm --filter @qalib/web exec eslint --fix .` rewrites them:

| Physical (fails)                         | Logical (use)                            |
| ---------------------------------------- | ---------------------------------------- |
| `ml-2`, `mr-2`, `pl-4`, `pr-4`           | `ms-2`, `me-2`, `ps-4`, `pe-4`           |
| `left-0`, `right-0`                      | `inset-s-0`, `inset-e-0`                 |
| `text-left`, `text-right`                | `text-start`, `text-end`                 |
| `rounded-l-md`, `rounded-tr`, `border-l` | `rounded-s-md`, `rounded-se`, `border-s` |
| `float-left`, `scroll-ml-4`              | `float-start`, `scroll-ms-4`             |

```tsx
// Bad: the icon's gap is on the wrong side in Arabic
<CheckIcon className="mr-2" />

// Good
<CheckIcon className="me-2" />
```

The rule checks `className` and class helpers (`cn`, `clsx`, `cva`). It can't see a class built in a variable elsewhere, so check those in review. New shadcn/ui components (`pnpm dlx shadcn@<version> add <name>` in `apps/web`) land in `src/shared/ui/atoms` and already use logical classes (`rtl: true` in `components.json`).

### End-to-end tests

Playwright starts the server and the web app from their builds, then tests them in Chromium. From the repo root:

```sh
pnpm build
pnpm --filter @qalib/web exec playwright install chromium   # once
pnpm --filter @qalib/web test:e2e
```

The server needs `DATABASE_URL` in `apps/server/.env` with migrations applied (`pnpm --filter @qalib/server db:migrate`). If a server or the web app is already running on its port, Playwright reuses it.

## CI

Every pull request and every push to `main` runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml). It has these jobs:

| Job       | What it checks                                                                                                                                                                                                                                                                                                                |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quality` | `pnpm format:check`, `pnpm lint` (ESLint and the [module boundaries](#module-boundaries)), `pnpm typecheck`                                                                                                                                                                                                                   |
| `test`    | `pnpm test` against a Postgres 17 container. The superuser only creates a normal role (not a superuser, no `CREATEDB` or `CREATEROLE`) and a test database it owns. The tests run as that role.                                                                                                                               |
| `build`   | `pnpm build` for every package and app                                                                                                                                                                                                                                                                                        |
| `e2e`     | Builds everything, runs migrations, then Playwright against the server and the web app, with the same Postgres setup as `test`. The report and traces are uploaded only when it fails.                                                                                                                                        |
| `docker`  | Builds both images from source (`deploy/compose.build.yaml`) and starts the self-hosting compose with throwaway passwords. Checks that the server refuses to start before the migrations, then runs them, waits for the healthchecks, and checks the stack (readiness, the status page, non-root users, no dev dependencies). |
| `ci`      | The gate: passes only if every job above succeeded                                                                                                                                                                                                                                                                            |

`ci` is the only required check on `main`. When you add a job to the workflow, add it to the `needs` list of `ci` too, or the gate won't wait for it.

To run the same checks locally, run the commands in [Install and check](#local-setup) from the repo root. `pnpm test` needs `TEST_DATABASE_URL` pointing at a test database owned by a normal user, as described in the PostgreSQL step above.

## Releases

A release is a version bump PR, then a tag `vX.Y.Z` on `main` that publishes the images and the GitHub Release. Only maintainers push tags. See [docs/releases.md](docs/releases.md).

## Outside contributors

The Jira board is private. If you're not on the team:

1. Open a GitHub issue that describes the bug or the change you want to make.
2. A maintainer creates the Jira task and replies with its key.
3. Follow the workflow above with that key.
