# Database

The Qalib server uses **PostgreSQL**. Every process (each web instance and each worker) opens its own connection pool, so plan your connection limit before you add processes.

## Processes

The server runs one process per role, from the same build:

- `ROLE=web`: the HTTP API. It answers `GET /api/health` (liveness) and `GET /api/health/ready` (readiness).
- `ROLE=worker`: background jobs, with no HTTP server.

`ROLE` is required. Start each role as its own process, e.g. `ROLE=web node dist/main.js` and `ROLE=worker node dist/main.js`.

## Connection settings

| Variable                                  | Default  | Meaning                                                                |
| ----------------------------------------- | -------- | ---------------------------------------------------------------------- |
| `DATABASE_URL`                            | required | `postgres://user:password@host:5432/dbname`, used by the app.          |
| `DATABASE_POOL_MAX`                       | `5`      | Maximum connections in this process's pool.                            |
| `DATABASE_ACQUIRE_TIMEOUT_MS`             | `5000`   | How long a query waits for a free (or new) connection before failing.  |
| `DATABASE_IDLE_TIMEOUT_MS`                | `30000`  | An idle connection is closed after this long.                          |
| `DATABASE_STATEMENT_TIMEOUT_MS`           | `15000`  | Postgres cancels any statement that runs longer (`statement_timeout`). |
| `DATABASE_IDLE_IN_TRANSACTION_TIMEOUT_MS` | `30000`  | Postgres ends a session left idle inside an open transaction.          |
| `MIGRATIONS_DATABASE_URL`                 | optional | A user allowed to change the schema, read only by `db:migrate`.        |

### How many connections you need

Every process keeps up to its own `DATABASE_POOL_MAX` connections, so the total has to stay below Postgres's `max_connections` (default 100):

```text
web instances × web pool + workers × worker pool + pg-boss + margin < max_connections
```

- **pg-boss** is the job queue (it arrives with the worker features) and keeps its own connections.
- **margin** covers migrations (one connection while they run), admin tools such as pgAdmin, and backups.

Example: 2 web instances with a pool of 10, 1 worker with a pool of 5, pg-boss with about 10, and a margin of 10 gives 2 × 10 + 1 × 5 + 10 + 10 = **45**, comfortably below 100.

### SSL

SSL comes from `sslmode` in the URL; there is no separate setting. The Node.js Postgres driver reads `sslmode` **more strictly than `psql`**:

- `sslmode=require` (and `prefer`, `verify-ca`, `verify-full`) **verifies the server certificate**, like `verify-full`. A self-signed certificate is rejected.
- To get `psql`'s meaning (encrypt, don't verify), add `uselibpqcompat=true`, e.g. `...?sslmode=require&uselibpqcompat=true`. This is weaker: use it only on a network you trust.
- Point to a CA file with `sslrootcert=/path/to/ca.pem`.

## Migrations

Migrations live in `apps/server/migrations`. Applying them is **always a separate step**, in development, self-hosting and deploys alike. The server never applies them:

```sh
pnpm --filter @qalib/server db:migrate     # from the repo, after a build
node dist/migrate.js                       # from apps/server in a build
docker compose run --rm server node dist/migrate.js   # self-hosting with Docker
```

- **At startup, both roles check** that the database has every migration in the build. If any is pending, the process logs one fatal line that names the command above and exits with code 1. It also exits if it can't check (database unreachable, no permission). It never runs against a schema it doesn't know.
- **Order on an upgrade:** stop or keep the old version running, run the migrations, then start the new version. Write breaking changes as expand/contract (AGENTS.md), so the old version keeps working on the migrated schema until it's replaced.
- Two runners at the same time are safe: the runner takes a Postgres advisory lock, so one waits for the other and then finds nothing left to do.

Migrations use `MIGRATIONS_DATABASE_URL` when it is set, otherwise `DATABASE_URL`. The runner keeps its applied migrations in the `drizzle` schema (`drizzle.__drizzle_migrations`), so that user needs the right to create a schema in the database.

The startup check connects with `DATABASE_URL` and only reads `drizzle.__drizzle_migrations`. With a single user that owns the database, nothing more is needed. With a separate DML user for the app, grant it read access once, as the DDL user, after the first migration:

```sql
GRANT USAGE ON SCHEMA drizzle TO <dml-user>;
GRANT SELECT ON drizzle.__drizzle_migrations TO <dml-user>;
```

## Health checks

- `GET /api/health`: **liveness**. Always `200` while the process is up, even if the database is down. Use it to decide whether to restart the process.
- `GET /api/health/ready`: **readiness**. Runs `SELECT 1` with a 2-second timeout. It returns `200`, or `503` with code `SERVICE_UNAVAILABLE` when the database doesn't answer. Use it to decide whether to send traffic to the process.
