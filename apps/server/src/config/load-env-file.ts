import { existsSync } from "node:fs";

/**
 * Loads KEY=value lines from an env file into process.env, if the file exists.
 * Variables already set in the environment win over the file.
 *
 * Done in code, not with Node's --env-file flag: Node 26 reads that flag from
 * anywhere on the command line, so `nest start --env-file .env` fails when
 * .env is missing, before the Nest CLI can skip it.
 *
 * The path is relative to the working directory (apps/server when run through
 * pnpm scripts), like Node's --env-file.
 */
export function loadEnvFileIfExists(path = ".env"): boolean {
  if (!existsSync(path)) {
    return false;
  }
  process.loadEnvFile(path);
  return true;
}
