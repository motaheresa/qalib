# Database

The Qalib server uses **PostgreSQL**. Every process (each web instance and each worker) opens its own connection pool, so plan your connection limit before you add processes.

## Processes

The server runs one process per role, from the same build:

- `ROLE=web`: the HTTP API. It answers `GET /api/health` (liveness) and `GET /api/health/ready` (readiness).
- `ROLE=worker`: background jobs, with no HTTP server.

`ROLE` is required. Start each role as its own process, e.g. `ROLE=web node dist/main.js` and `ROLE=worker node dist/main.js`.

## Connection settings

| Variable                                  | Default  | Meaning                                                                  |
| ----------------------------------------- | -------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`                            | required | `postgres://user:password@host:5432/dbname`, used by the app.            |
| `DATABASE_POOL_MAX`                       | `5`      | Maximum connections in this process's pool.                              |
| `DATABASE_ACQUIRE_TIMEOUT_MS`             | `5000`   | How long a query waits for a free (or new) connection before failing.    |
| `DATABASE_IDLE_TIMEOUT_MS`                | `30000`  | An idle connection is closed after this long.                            |
| `DATABASE_STATEMENT_TIMEOUT_MS`           | `15000`  | Postgres cancels any statement that runs longer (`statement_timeout`).   |
| `DATABASE_IDLE_IN_TRANSACTION_TIMEOUT_MS` | `30000`  | Postgres ends a session left idle inside an open transaction.            |
| `MIGRATIONS_DATABASE_URL`                 | optional | A user allowed to change the schema, used only for migrations.           |
| `RUN_MIGRATIONS`                          | `true`   | Apply pending migrations at startup. Set `false` to run them separately. |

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

Migrations live in `apps/server/migrations` and are applied by the server's own runner:

- **At startup** when `RUN_MIGRATIONS=true` (the default, simplest for self-hosting). Web and worker can start together: the runner takes a Postgres advisory lock, so one waits for the other and then finds nothing left to do.
- **Separately** with `pnpm --filter @qalib/server db:migrate` (after a build), e.g. as a release step. Then set `RUN_MIGRATIONS=false` on the processes.

Migrations use `MIGRATIONS_DATABASE_URL` when it is set, otherwise `DATABASE_URL`. The runner keeps its applied migrations in the `drizzle` schema (`drizzle.__drizzle_migrations`), so that user needs the right to create a schema in the database.

## Health checks

- `GET /api/health`: **liveness**. Always `200` while the process is up, even if the database is down. Use it to decide whether to restart the process.
- `GET /api/health/ready`: **readiness**. Runs `SELECT 1` with a 2-second timeout. It returns `200`, or `503` with code `SERVICE_UNAVAILABLE` when the database doesn't answer. Use it to decide whether to send traffic to the process.
