import { defineConfig } from "drizzle-kit";

/**
 * drizzle-kit (generate only: migrations run through our own locked runner,
 * src/common/database/run-migrations.ts).
 * Each module keeps its tables in src/modules/<name>/<name>.schema.ts.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/modules/*/*.schema.ts",
  out: "./migrations",
  // Same as the client: camelCase in code, snake_case in the database.
  casing: "snake_case",
});
