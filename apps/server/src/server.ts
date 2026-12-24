import "reflect-metadata";

import { bootstrap, registerShutdownHandlers } from "./bootstrap.js";
import { runMigrationsOrExit } from "./common/database/run-migrations.js";
import {
  createLogger,
  isPrettyLogging,
} from "./common/logging/pino-options.js";
import { initSentry } from "./common/observability/sentry.js";
import { loadConfigOrExit } from "./config/load-config.js";

// Loaded by main.ts only after telemetry has started (see main.ts).
const config = loadConfigOrExit(process.env);
initSentry(config);
if (config.RUN_MIGRATIONS) {
  // Both roles may do this at the same time: the runner's lock serialises them.
  await runMigrationsOrExit({
    databaseUrl: config.MIGRATIONS_DATABASE_URL ?? config.DATABASE_URL,
    // Nest (and its Pino logger) isn't up yet: same setup, built directly.
    logger: createLogger({ pretty: isPrettyLogging(config.NODE_ENV) }),
  });
}
const handles = await bootstrap(config);
registerShutdownHandlers(handles);
