import "reflect-metadata";

import { bootstrap, registerShutdownHandlers } from "./bootstrap.js";
import { checkMigrationsOrExit } from "./common/database/check-migrations.js";
import {
  createLogger,
  isPrettyLogging,
} from "./common/logging/pino-options.js";
import { initSentry } from "./common/observability/sentry.js";
import { loadConfigOrExit } from "./config/load-config.js";

// Loaded by main.ts only after telemetry has started (see main.ts).
const config = loadConfigOrExit(process.env);
initSentry(config);
// Migrations are a separate step (`pnpm db:migrate`). Both roles refuse to
// start while any are pending, rather than run against an unknown schema.
await checkMigrationsOrExit({
  databaseUrl: config.DATABASE_URL,
  // Nest (and its Pino logger) isn't up yet: same setup, built directly.
  logger: createLogger({ pretty: isPrettyLogging(config.NODE_ENV) }),
});
const handles = await bootstrap(config);
registerShutdownHandlers(handles);
