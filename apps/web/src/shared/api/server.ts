import "server-only";

import type { z } from "zod";

import { getEnv } from "@/shared/config/env";

import { apiFetch, type ApiResult } from "./client";

/**
 * For server components: they can't call a relative URL, so they reach Nest
 * directly at API_INTERNAL_URL. Never cached: it reads live data.
 */
export function serverApi<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  return apiFetch(getEnv().API_INTERNAL_URL, path, schema, {
    cache: "no-store",
    ...init,
  });
}
