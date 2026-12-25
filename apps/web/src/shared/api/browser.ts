import type { z } from "zod";

import { apiFetch, type ApiResult } from "./client";

/**
 * For client components: /api on the same domain. nginx proxies it to Nest
 * in production; in dev, a rewrite in next.config.ts does.
 */
export function browserApi<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  return apiFetch("", path, schema, init);
}
