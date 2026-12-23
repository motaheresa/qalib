import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";

import { APP_CONFIG } from "./config/config.module.js";
import type { AppConfig } from "./config/config.schema.js";

// Long enough to be idle, short enough for every platform's timer limit.
const IDLE_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Placeholder worker: logs that it started and stays alive until shutdown.
 * The idle timer keeps Node's event loop busy; without it a worker with no
 * HTTP server would exit right away. pg-boss's polling replaces it later.
 */
@Injectable()
export class WorkerService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(WorkerService.name);
  private idleTimer: NodeJS.Timeout | undefined;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  get isRunning(): boolean {
    return this.idleTimer !== undefined;
  }

  onApplicationBootstrap(): void {
    this.idleTimer = setInterval(() => undefined, IDLE_INTERVAL_MS);
    this.logger.log(`Worker started (NODE_ENV=${this.config.NODE_ENV})`);
  }

  onApplicationShutdown(): void {
    clearInterval(this.idleTimer);
    this.idleTimer = undefined;
    this.logger.log("Worker stopped");
  }
}
