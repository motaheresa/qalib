# syntax=docker/dockerfile:1
# The Qalib API server. One image for both roles: run one container per role
# with ROLE=web or ROLE=worker. Build from the repo root:
#   docker build -f apps/server/Dockerfile -t qalib-server .

# node:26.15.1-slim (Debian trixie, glibc), pinned by digest.
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS base
ENV TURBO_TELEMETRY_DISABLED=1
# pnpm, as in package.json's packageManager (Node 26 no longer bundles
# corepack). Its own install script must run: it replaces the placeholder
# `pnpm` file with the native binary for this platform. Without it, Turbo
# (which starts pnpm directly, with no shell) fails with "Exec format error".
# npm 11 warns that the script isn't in allowScripts, and still runs it.
# Build stages only: the runtime image has no pnpm.
RUN npm install --global pnpm@12.30.1

# Only the server and the workspace packages it uses, with a lockfile cut
# down to their dependencies.
FROM base AS prune
WORKDIR /repo
COPY . .
RUN pnpm dlx turbo@2.11.17 prune @qalib/server --docker

FROM base AS build
WORKDIR /repo
# Dependencies first, so this layer is reused until a package.json or the
# lockfile changes. allowBuilds in pnpm-workspace.yaml still denies
# dependencies' install scripts.
COPY --from=prune /repo/out/json/ ./
RUN pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ ./
RUN pnpm turbo run build --filter=@qalib/server
# The server with production dependencies only, and its workspace packages
# copied in (their package.json "files": dist, migrations).
RUN pnpm --filter=@qalib/server deploy --prod /out

# node:26.15.1-slim, the same digest as above.
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS runtime
ENV NODE_ENV=production
# Inside a container the server must listen on the container's interface;
# which host ports reach it is decided by publishing, not here.
ENV HOST=0.0.0.0
WORKDIR /app
# Owned by root and read-only for the app's user: the process can't change
# its own code.
COPY --from=build /out ./
COPY deploy/healthcheck.mjs ./healthcheck.mjs
USER node
EXPOSE 3000
# Exec form: node is the process that receives SIGTERM from `docker stop`.
CMD ["node", "dist/main.js"]
