# Self-hosting

Qalib runs as four parts:

| Part         | What it is                                                             | Port |
| ------------ | ---------------------------------------------------------------------- | ---- |
| **server**   | The API (`apps/server`, `ROLE=web`). Everything under `/api`.          | 3000 |
| **worker**   | Background jobs: the same build as the server, `ROLE=worker`. No HTTP. | —    |
| **web**      | The web app (`apps/web`, Next.js). Every page outside `/api`.          | 3001 |
| **Postgres** | PostgreSQL 17.                                                         | 5432 |

Your reverse proxy puts the server and the web app on **one domain**: `/api` goes to the server, everything else to the web app.

There are two ways to run it: **with Docker** (simplest) or **without Docker** (Node.js and a process manager). Both run the same code.

**Migrations are always a separate step.** The server never applies them: on startup it checks the database, and if a migration is pending it logs the command to run and exits. Run the migrations after every install or upgrade, before starting the new version. See [Database](database.md#migrations).

## With Docker

You need Docker with the Compose plugin, and a clone of this repository. The files are in [`deploy/`](../deploy).

### Install

```sh
cd deploy
cp .env.example .env
```

Fill in `.env`. Generate each password with `openssl rand -hex 32`:

- `POSTGRES_PASSWORD`: the Postgres superuser, only used to create the app's role on the first start and for administration.
- `QALIB_DB_PASSWORD`: the app's role. Hex is safest: this password goes inside a connection URL.

Then build, migrate and start:

```sh
docker compose build
docker compose up -d --wait postgres
docker compose run --rm server node dist/migrate.js
docker compose up -d --wait
```

On its first start with an empty volume, Postgres runs [`initdb/01-app-role.sh`](../deploy/initdb/01-app-role.sh). It creates the app's role (not a superuser, can't create databases or roles) and the `qalib` database it owns. The server, the worker and the migrations connect as that role.

`docker compose ps` shows the state, and `docker compose logs -f server` follows the server's logs (JSON lines).

### Ports and the firewall

The compose file publishes the server and the web app on **`127.0.0.1` only**, and Postgres not at all. Docker's published ports bypass host firewalls such as UFW, so a port published on all interfaces would be open to the internet even if your firewall says otherwise. Your reverse proxy runs on the same host and reaches `127.0.0.1:3000` and `127.0.0.1:3001`.

To change the host ports, set `QALIB_SERVER_PORT` and `QALIB_WEB_PORT` in `.env`.

### Upgrade

```sh
git pull
docker compose build
docker compose run --rm server node dist/migrate.js
docker compose up -d --wait
```

The old containers keep running while the migrations run. Breaking schema changes are written in two steps (expand, then contract), so the old version keeps working on the migrated database until it is replaced.

### Other settings

The server reads its settings from environment variables, listed in [`apps/server/.env.example`](../apps/server/.env.example), for example `SENTRY_DSN` or the database pool size. To set one, add it under `x-server.environment` in `compose.yaml`, so both the server and the worker get it. The web app's settings are in [`apps/web/.env.example`](../apps/web/.env.example); add them under the `web` service's `environment`.

### Error monitoring for the web app

The web app reports errors from two places (see [Observability](observability.md#sentry)):

- **The Next server**: add `SENTRY_DSN` under the `web` service's `environment` in `compose.yaml`.
- **The browser**: its DSN is built into the browser code, so it's set when the image is built. Set `QALIB_WEB_PUBLIC_SENTRY_DSN` in `.env`, then rebuild the web image:

  ```sh
  docker compose build web
  docker compose up -d --wait web
  ```

  Without Compose: `docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_SENTRY_DSN=<your DSN> .` from the repo root. Images built without it, like the ones we publish, have browser error reporting off.

## Without Docker

You need Node.js (the version in [`.nvmrc`](../.nvmrc)), pnpm (the version in `package.json`'s `packageManager`), PostgreSQL 17, and a process manager. The examples use [PM2](https://pm2.keymetrics.io/); systemd works as well.

1. **Database.** Create a role for the app (not a superuser) and a database it owns. [Database](database.md) explains the options, including separate users for migrations and for the app.
2. **Build.**

   ```sh
   pnpm install --frozen-lockfile
   pnpm build
   ```

3. **Migrate.**

   ```sh
   cd apps/server
   DATABASE_URL=postgres://qalib:<password>@127.0.0.1:5432/qalib node dist/migrate.js
   ```

4. **Prepare the web app.** Next.js builds a self-contained server in `apps/web/.next/standalone`. Copy the static files next to it:

   ```sh
   cp -r apps/web/.next/static apps/web/.next/standalone/apps/web/.next/static
   ```

5. **Start the three processes.** The server and the worker run the same build with a different `ROLE`. An example PM2 file, `ecosystem.config.cjs` at the repo root:

   ```js
   const database = "postgres://qalib:<password>@127.0.0.1:5432/qalib";

   module.exports = {
     apps: [
       {
         name: "qalib-server",
         cwd: "apps/server",
         script: "dist/main.js",
         env: { NODE_ENV: "production", ROLE: "web", DATABASE_URL: database },
       },
       {
         name: "qalib-worker",
         cwd: "apps/server",
         script: "dist/main.js",
         env: {
           NODE_ENV: "production",
           ROLE: "worker",
           DATABASE_URL: database,
         },
       },
       {
         name: "qalib-web",
         cwd: "apps/web/.next/standalone",
         script: "apps/web/server.js",
         env: { NODE_ENV: "production", PORT: "3001", HOSTNAME: "127.0.0.1" },
       },
     ],
   };
   ```

   ```sh
   pm2 start ecosystem.config.cjs
   pm2 save
   ```

   Keep the passwords out of the repository: read them from the environment, or from a file only the service user can read. The server listens on `127.0.0.1:3000` by default.

To upgrade: pull, build, migrate, copy the static files again, then `pm2 reload all`.

For browser error monitoring, set `NEXT_PUBLIC_SENTRY_DSN` in the environment of `pnpm build`: it is built into the browser code. `SENTRY_DSN` (Next server errors) goes in the `qalib-web` process's `env`.

## Reverse proxy

One domain, two upstreams: `/api` to the server, everything else to the web app. Both examples terminate TLS.

### Caddy

Caddy gets and renews the certificate itself.

```caddy
qalib.example.com {
	handle /api/* {
		reverse_proxy 127.0.0.1:3000
	}
	handle {
		reverse_proxy 127.0.0.1:3001
	}
}
```

### nginx

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name qalib.example.com;

    ssl_certificate     /etc/letsencrypt/live/qalib.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/qalib.example.com/privkey.pem;

    proxy_set_header Host              $host;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
    }

    location / {
        proxy_pass http://127.0.0.1:3001;
    }
}
```
