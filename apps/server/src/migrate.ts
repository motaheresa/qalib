// Runs pending migrations and exits: `pnpm db:migrate` (`node dist/migrate.js`
// in a build). The server never migrates: this is always a separate step,
// in dev, self-hosting and deploys. Needs only the database URLs, not ROLE or
// the rest of the server's config.
import { z } from "zod";

import { runMigrationsOrExit } from "./common/database/run-migrations.js";
import {
  createLogger,
  isPrettyLogging,
} from "./common/logging/pino-options.js";
import { configSchema, postgresUrl } from "./config/config.schema.js";
import { loadConfigOrExit } from "./config/load-config.js";
import { loadEnvFileIfExists } from "./config/load-env-file.js";

const migrationsConfigSchema = z.object({
  // Only to choose JSON or pretty logs, like the server.
  NODE_ENV: configSchema.shape.NODE_ENV,
  DATABASE_URL: postgresUrl,
  // A user allowed to change the schema (DDL), when the app's user isn't.
  // Only this script gets it: the server never needs DDL rights.
  MIGRATIONS_DATABASE_URL: postgresUrl.optional(),
});

loadEnvFileIfExists(".env");
const config = loadConfigOrExit(process.env, {
  schema: migrationsConfigSchema,
});
await runMigrationsOrExit({
  databaseUrl: config.MIGRATIONS_DATABASE_URL ?? config.DATABASE_URL,
  logger: createLogger({ pretty: isPrettyLogging(config.NODE_ENV) }),
});
