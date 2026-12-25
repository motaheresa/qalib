import { z } from "zod";

import type { ApiResult } from "@/shared/api/client";

/** GET /api/health/ready answers this when the database is reachable. */
export const readySchema = z.object({ status: z.literal("ok") });

export type Readiness =
  | { kind: "ready" }
  | { kind: "problem"; code: string; requestId: string | undefined }
  | { kind: "unreachable" };

/** What the status page shows for each API result. */
export function toReadiness(result: ApiResult<unknown>): Readiness {
  if (result.ok) {
    return { kind: "ready" };
  }
  if (result.problem !== null) {
    return {
      kind: "problem",
      code: result.problem.code,
      requestId: result.problem.request_id,
    };
  }
  return { kind: "unreachable" };
}
