import type { ProblemDetails } from "@qalib/contracts";
import type { z } from "zod";

/**
 * The result of an API call. It never throws for an HTTP error: the caller
 * handles each case.
 * - ok: the body matched the schema.
 * - problem: the API answered with RFC 9457 problem details.
 * - error: no usable answer (network error, non-problem error body, or a
 *   body that doesn't match the schema). `status` is null without a response.
 */
export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; problem: ProblemDetails }
  | { ok: false; status: number | null; problem: null; error: string };

const PROBLEM_JSON = "application/problem+json";

function isProblemDetails(body: unknown): body is ProblemDetails {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const value = body as Record<string, unknown>;
  return (
    typeof value.type === "string" &&
    typeof value.title === "string" &&
    typeof value.status === "number" &&
    typeof value.code === "string"
  );
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

/**
 * Calls the Nest API. `baseUrl` is "" in the browser (same-domain /api) and
 * API_INTERNAL_URL on the server; `path` starts with /api.
 */
export async function apiFetch<T>(
  baseUrl: string,
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  const headers = new Headers(init.headers);
  if (!headers.has("accept")) {
    headers.set("accept", `application/json, ${PROBLEM_JSON}`);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
      ...init,
      headers,
    });
  } catch (error) {
    return {
      ok: false,
      status: null,
      problem: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.startsWith(PROBLEM_JSON)) {
    const body = await readJson(response);
    if (isProblemDetails(body)) {
      return { ok: false, status: response.status, problem: body };
    }
    return {
      ok: false,
      status: response.status,
      problem: null,
      error: "Malformed problem details",
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      problem: null,
      error: `HTTP ${String(response.status)}`,
    };
  }

  const parsed = schema.safeParse(await readJson(response));
  if (!parsed.success) {
    return {
      ok: false,
      status: response.status,
      problem: null,
      error: "Unexpected response body",
    };
  }
  return { ok: true, status: response.status, data: parsed.data };
}
