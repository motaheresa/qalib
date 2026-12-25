# syntax=docker/dockerfile:1
# The Qalib web app (Next.js standalone output). Build from the repo root:
#   docker build -f apps/web/Dockerfile -t qalib-web .

# node:26.15.1-slim (Debian trixie, glibc), pinned by digest.
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS base
ENV TURBO_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1
# pnpm, as in package.json's packageManager (Node 26 no longer bundles
# corepack). Its own install script must run: it replaces the placeholder
# `pnpm` file with the native binary for this platform. Without it, Turbo
# (which starts pnpm directly, with no shell) fails with "Exec format error".
# npm 11 warns that the script isn't in allowScripts, and still runs it.
# Build stages only: the runtime image has no pnpm.
RUN npm install --global pnpm@12.30.1

# Only the web app and the workspace packages it uses, with a lockfile cut
# down to their dependencies.
FROM base AS prune
WORKDIR /repo
COPY . .
RUN pnpm dlx turbo@2.11.17 prune @qalib/web --docker

FROM base AS build
WORKDIR /repo
# Dependencies first, so this layer is reused until a package.json or the
# lockfile changes. allowBuilds in pnpm-workspace.yaml still denies
# dependencies' install scripts.
COPY --from=prune /repo/out/json/ ./
RUN pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ ./
# Browser error monitoring: the DSN is inlined into the browser code at build
# time, so it's a build argument. Empty by default: the images we publish are
# built without it, and Sentry stays off in the browser.
ARG NEXT_PUBLIC_SENTRY_DSN=""
# Fonts (next/font/google) are downloaded here, at build time, and served
# from the app afterwards.
RUN pnpm turbo run build --filter=@qalib/web

# node:26.15.1-slim, the same digest as above.
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
# Docker sets HOSTNAME to the container id; Next's standalone server binds to
# HOSTNAME, so set the address explicitly.
ENV HOSTNAME=0.0.0.0 PORT=3001
WORKDIR /app
# The standalone output already holds only the dependencies the app uses
# (traced by Next), laid out like the monorepo. Static assets are copied next
# to it, as Next expects. Owned by root: the app can't change its own code.
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY deploy/healthcheck.mjs ./healthcheck.mjs
# Next writes its runtime cache here; the only folder the app may write to.
RUN mkdir -p apps/web/.next/cache && chown node:node apps/web/.next/cache
USER node
EXPOSE 3001
# Exec form: node is the process that receives SIGTERM from `docker stop`.
CMD ["node", "apps/web/server.js"]
