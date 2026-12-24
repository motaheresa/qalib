// Runs pending migrations and exits: `pnpm db:migrate` (the release step in
// production). Needs only the database URLs, not ROLE or the rest of the
// server's config.
import { z } from "zod";

import { runMigrations } from "./common/database/run-migrations.js";
import { postgresUrl } from "./config/config.schema.js";
import { loadConfigOrExit } from "./config/load-config.js";
import { loadEnvFileIfExists } from "./config/load-env-file.js";

const migrationsConfigSchema = z.object({
  DATABASE_URL: postgresUrl,
  MIGRATIONS_DATABASE_URL: postgresUrl.optional(),
});

loadEnvFileIfExists(".env");
const config = loadConfigOrExit(process.env, migrationsConfigSchema);
await runMigrations({
  databaseUrl: config.MIGRATIONS_DATABASE_URL ?? config.DATABASE_URL,
});
