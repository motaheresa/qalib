import { Controller, Get, VERSION_NEUTRAL } from "@nestjs/common";

export interface HealthResponse {
  status: "ok";
}

/** Liveness check. Version neutral: served at /api/health, not /api/v1/health. */
@Controller({ path: "health", version: VERSION_NEUTRAL })
export class HealthController {
  @Get()
  check(): HealthResponse {
    return { status: "ok" };
  }
}
