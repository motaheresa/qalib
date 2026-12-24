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

4. **PostgreSQL.** Install PostgreSQL and create these yourself (with pgAdmin or `psql`). The project has no script that creates databases or users.
   - **A development database**, e.g. `qalib_dev`. Its URL goes in `DATABASE_URL`.
   - **A test database**, e.g. `qalib_test`, used only by the tests. Its URL goes in `TEST_DATABASE_URL`. The tests create and drop their own schemas there, so never point it at a database whose data you need. Without it, `pnpm test` stops with an error.
   - **Users.** The simplest setup is one user that owns both databases. That user can do everything the app and the migrations need.
   - **Optional: separate users**, closer to production:
     - **A DDL user** for migrations (`MIGRATIONS_DATABASE_URL`). It needs to connect to the database and to create schemas in it (the migration runner keeps its records in a `drizzle` schema), and to create and change tables in the app's schemas. Making it the owner of the database is the simplest way to give it all of that.
     - **A DML user** for the app (`DATABASE_URL`). It needs to connect, to use the app's schemas, and to read, insert, update and delete rows in their tables, and to use their sequences. It must not be able to create or change tables. Set default privileges for the DDL user, so tables it creates later are granted to the DML user automatically.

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

6. **Run the server.** The server runs one process per role (`web` and `worker`). From `apps/server`:
   - `pnpm dev` builds once, then runs a watch build plus both roles, with prefixed output.
   - `pnpm dev:web` or `pnpm dev:worker` runs a single role.

   Both read the same `.env`. The `ROLE` set by the script wins over `.env`.

## CI

Every pull request and every push to `main` runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml). It has these jobs:

| Job       | What it checks                                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quality` | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`                                                                                                                                              |
| `test`    | `pnpm test` against a Postgres 17 container. The superuser only creates a normal role (not a superuser, no `CREATEDB` or `CREATEROLE`) and a test database it owns. The tests run as that role. |
| `build`   | `pnpm build` for every package and app                                                                                                                                                          |
| `ci`      | The gate: passes only if every job above succeeded                                                                                                                                              |

`ci` is the only required check on `main`. When you add a job to the workflow, add it to the `needs` list of `ci` too, or the gate won't wait for it.

To run the same checks locally, run the commands in [Install and check](#local-setup) from the repo root. `pnpm test` needs `TEST_DATABASE_URL` pointing at a test database owned by a normal user, as described in the PostgreSQL step above.

## Outside contributors

The Jira board is private. If you're not on the team:

1. Open a GitHub issue that describes the bug or the change you want to make.
2. A maintainer creates the Jira task and replies with its key.
3. Follow the workflow above with that key.
