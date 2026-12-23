import { Controller, Get, VERSION_NEUTRAL } from "@nestjs/common";

import { Public } from "../../common/auth/public.decorator.js";

export interface HealthResponse {
  status: "ok";
}

/** Liveness check. Version neutral: served at /api/health, not /api/v1/health. */
@Public()
@Controller({ path: "health", version: VERSION_NEUTRAL })
export class HealthController {
  @Get()
  check(): HealthResponse {
    return { status: "ok" };
  }
}
