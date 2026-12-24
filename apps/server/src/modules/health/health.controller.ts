import {
  Controller,
  Get,
  Inject,
  Logger,
  VERSION_NEUTRAL,
} from "@nestjs/common";
import { ERROR_CODES } from "@qalib/contracts";
import { sql } from "drizzle-orm";

import { Public } from "../../common/auth/public.decorator.js";
import {
  DATABASE,
  type Database,
} from "../../common/database/database.module.js";
import { AppError } from "../../common/errors/app-error.js";

export interface HealthResponse {
  status: "ok";
}

/** A readiness probe must answer quickly, even when the database hangs. */
export const READINESS_TIMEOUT_MS = 2_000;

/** The most useful message: Drizzle wraps the driver error in `cause`. */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  return error.cause instanceof Error ? error.cause.message : error.message;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Timed out after ${String(ms)} ms`));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timer);
  });
}

/**
 * Health checks for the web process. Version neutral: served at /api/health,
 * not /api/v1/health.
 */
@Public()
@Controller({ path: "health", version: VERSION_NEUTRAL })
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /** Liveness: the process is up. Never touches the database. */
  @Get()
  check(): HealthResponse {
    return { status: "ok" };
  }

  /** Readiness: the process can serve requests, so the database answers. */
  @Get("ready")
  async ready(): Promise<HealthResponse> {
    try {
      await withTimeout(this.db.execute(sql`select 1`), READINESS_TIMEOUT_MS);
    } catch (error: unknown) {
      this.logger.warn(`Database is not reachable: ${describeError(error)}`);
      throw new AppError(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        "The database is not reachable.",
      );
    }
    return { status: "ok" };
  }
}
