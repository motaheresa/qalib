import "reflect-metadata";

import { bootstrap, registerShutdownHandlers } from "./bootstrap.js";
import { runMigrations } from "./common/database/run-migrations.js";
import { initSentry } from "./common/observability/sentry.js";
import { loadConfigOrExit } from "./config/load-config.js";

// Loaded by main.ts only after telemetry has started (see main.ts).
const config = loadConfigOrExit(process.env);
initSentry(config);
if (config.RUN_MIGRATIONS) {
  // Both roles may do this at the same time: the runner's lock serialises them.
  await runMigrations({
    databaseUrl: config.MIGRATIONS_DATABASE_URL ?? config.DATABASE_URL,
  });
}
const handles = await bootstrap(config);
registerShutdownHandlers(handles);
