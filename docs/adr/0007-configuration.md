# 0007. Configuration

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-11, QAL-6, QAL-20

## Context

One codebase runs self-hosted and as the public service; the only difference is config and env (AGENTS.md). A misconfigured process should fail at startup, with every problem listed, not at first use.

## Decision

- **Environment variables only**, validated with Zod at startup: the server's `config.schema.ts`, the web app's `env-schema.ts`, and a small schema for the migrate command.
- **Every problem at once**, as one fatal log line (context `Config`), then exit 1.
- **Secure defaults**: `NODE_ENV` defaults to `production`, `HOST` to `127.0.0.1`. Required values (`ROLE`, `DATABASE_URL`) have no default; features that need an external service (Sentry, OpenTelemetry) are off until set.
- `.env` files are a development convenience; the real environment wins over them.
- **Business settings will live in the database**, not in env.

## Alternatives considered

- **`@nestjs/config`**: it only covers Nest, while we validate before Nest starts, in the migrate command and in the web app.
- **Config files**: secrets would end up in files and images, with one more format per environment.

## Consequences

- Good: one typed config object per process; a bad deploy fails immediately, with the full list of problems; no secrets in images.
- Bad: every setting is a variable to document (`.env.example`), and a config change means a restart.
