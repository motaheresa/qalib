import {
  type INestApplication,
  type INestApplicationContext,
  Logger,
  VersioningType,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Logger as PinoLogger } from "nestjs-pino";

import { AppModule } from "./app.module.js";
import { closeSentry } from "./common/observability/sentry.js";
import { shutdownTelemetry } from "./common/observability/telemetry.js";
import { requestIdMiddleware } from "./common/request-context/request-id.middleware.js";
import type { AppConfig } from "./config/config.schema.js";
import { WorkerModule } from "./worker.module.js";

const logger = new Logger("Bootstrap");

export interface ServerHandles {
  web?: INestApplication;
  worker?: INestApplicationContext;
}

/**
 * HTTP setup shared by the real server and the tests. Call it before
 * app.init()/listen(): middleware added with app.use() here runs before the
 * modules' own middleware (such as the logger's), which Nest adds at init.
 * Every route lives under /api, and versioned routes under /api/v<n>.
 */
export function configureWebApp(app: INestApplication): void {
  // Pino replaces Nest's default logger (logs buffered until now are flushed).
  app.useLogger(app.get(PinoLogger));
  app.use(requestIdMiddleware);
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI });
}

export async function startWeb(config: AppConfig): Promise<INestApplication> {
  // Nest types its options as classes, but a plain object is its documented usage.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const app = await NestFactory.create(AppModule.forRoot(config), {
    bufferLogs: true,
  });
  configureWebApp(app);
  await app.listen(config.PORT, config.HOST);
  logger.log(
    `HTTP server listening on http://${config.HOST}:${String(config.PORT)}`,
  );
  return app;
}

/** Starts the worker as an application context: no HTTP server, no port. */
export async function startWorker(
  config: AppConfig,
): Promise<INestApplicationContext> {
  const worker = await NestFactory.createApplicationContext(
    WorkerModule.forRoot(config),
    // Nest types its options as classes, but a plain object is its documented usage.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
    { bufferLogs: true },
  );
  worker.useLogger(worker.get(PinoLogger));
  return worker;
}

/** Starts web, worker or both, depending on ROLE. */
export async function bootstrap(config: AppConfig): Promise<ServerHandles> {
  const handles: ServerHandles = {};
  if (config.ROLE === "web" || config.ROLE === "all") {
    handles.web = await startWeb(config);
  }
  if (config.ROLE === "worker" || config.ROLE === "all") {
    handles.worker = await startWorker(config);
  }
  return handles;
}

/**
 * Closes web first (stop taking requests, finish open ones), then the worker.
 * close() runs Nest's shutdown hooks (onModuleDestroy, beforeApplicationShutdown,
 * onApplicationShutdown) for every module.
 */
export async function closeServer(handles: ServerHandles): Promise<void> {
  await handles.web?.close();
  await handles.worker?.close();
}

/**
 * Sends what is still buffered (last spans, metrics and Sentry events) and
 * stops both SDKs. Runs after the app is closed, so in-flight requests have
 * finished their spans. No-op for whatever is off.
 */
export async function flushObservability(timeoutMs: number): Promise<void> {
  await Promise.all([shutdownTelemetry(), closeSentry(timeoutMs)]);
}

/** How long a graceful shutdown may take before the process is forced to exit. */
export const SHUTDOWN_TIMEOUT_MS = 10_000;

/**
 * Closes everything and exits: code 0 when closing finishes, code 1 when it
 * fails or takes longer than timeoutMs.
 * timeoutMs is a parameter only so tests don't wait 10 seconds.
 */
export async function shutdownGracefully(
  handles: ServerHandles,
  signal: NodeJS.Signals,
  timeoutMs: number = SHUTDOWN_TIMEOUT_MS,
): Promise<void> {
  logger.log(`Received ${signal}, shutting down`);
  const forceExitTimer = setTimeout(() => {
    logger.error(
      `Shutdown did not finish within ${String(timeoutMs)} ms, forcing exit`,
    );
    process.exit(1);
  }, timeoutMs);
  // The timer only guards a hanging close; it must never keep the process alive.
  forceExitTimer.unref();

  try {
    await closeServer(handles);
    // Inside the same timeout: a slow collector can't hold the process forever.
    await flushObservability(timeoutMs);
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error: unknown) {
    clearTimeout(forceExitTimer);
    logger.error("Error during shutdown", error);
    process.exit(1);
  }
}

/**
 * One coordinator for graceful shutdown. Nest's enableShutdownHooks() is not
 * used: with ROLE=all each context would kill the process as soon as it
 * finished closing, cutting the other one short.
 */
export function registerShutdownHandlers(handles: ServerHandles): void {
  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    void shutdownGracefully(handles, signal);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
