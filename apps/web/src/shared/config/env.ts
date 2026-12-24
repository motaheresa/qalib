import "server-only";

import { envSchema, type WebEnv } from "./env-schema";

let cached: WebEnv | undefined;

/**
 * The validated environment, for server-side code. It was already checked at
 * startup (src/instrumentation.ts), so this parse can't fail there; it is read
 * lazily so `next build` doesn't need the runtime env.
 */
export function getEnv(): WebEnv {
  cached ??= envSchema.parse(process.env);
  return cached;
}
