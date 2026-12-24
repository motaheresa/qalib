import "server-only";

import { serverApi } from "@/shared/api/server";

import { type Readiness, readySchema, toReadiness } from "./readiness";

export async function getReadiness(): Promise<Readiness> {
  return toReadiness(await serverApi("/api/health/ready", readySchema));
}
