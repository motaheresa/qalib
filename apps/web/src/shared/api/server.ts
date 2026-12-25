import "server-only";

import { REQUEST_ID_HEADER } from "@qalib/contracts";
import { headers } from "next/headers";
import type { z } from "zod";

import { getEnv } from "@/shared/config/env";
import { getRequestLogger } from "@/shared/logging/logger";

import { apiFetch, type ApiResult } from "./client";

/**
 * For server components: they can't call a relative URL, so they reach Nest
 * directly at API_INTERNAL_URL. Never cached: it reads live data.
 *
 * It forwards the page request's X-Request-Id (set by src/proxy.ts), so the
 * web app and the API log the same id, and logs one line per call with it.
 * An API error is returned, not thrown, and not reported to Sentry here:
 * Nest already reports its own unexpected errors.
 */
export async function serverApi<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  const requestHeaders = new Headers(init.headers);
  const requestId = (await headers()).get(REQUEST_ID_HEADER);
  if (requestId !== null && !requestHeaders.has(REQUEST_ID_HEADER)) {
    requestHeaders.set(REQUEST_ID_HEADER, requestId);
  }

  const started = performance.now();
  const result = await apiFetch(getEnv().API_INTERNAL_URL, path, schema, {
    cache: "no-store",
    ...init,
    headers: requestHeaders,
  });
  const logger = await getRequestLogger();
  logger.info(
    {
      path,
      status: result.status,
      ok: result.ok,
      duration_ms: Math.round(performance.now() - started),
    },
    "API call",
  );
  return result;
}
