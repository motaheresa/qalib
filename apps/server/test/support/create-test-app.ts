import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { DestinationStream } from "pino";
import type { App } from "supertest/types.js";

import { AppModule } from "../../src/app.module.js";
import { configureWebApp } from "../../src/bootstrap.js";
import { configSchema } from "../../src/config/config.schema.js";
import { requireTestDatabaseUrl } from "./test-database.js";
import { TestRoutesModule } from "./test-routes.module.js";

export type LogLine = Record<string, unknown>;

/** A pino destination that keeps every JSON log line in memory. */
export class MemoryLogs implements DestinationStream {
  private readonly raw: string[] = [];

  write(line: string): void {
    this.raw.push(line);
  }

  /** Everything written so far, as one string (for "never appears" checks). */
  text(): string {
    return this.raw.join("");
  }

  lines(): LogLine[] {
    return this.raw.map((line) => JSON.parse(line) as LogLine);
  }

  clear(): void {
    this.raw.length = 0;
  }
}

export interface TestApp {
  app: INestApplication<App>;
  logs: MemoryLogs;
}

export interface TestAppOptions {
  /** Defaults to TEST_DATABASE_URL; pass an unreachable URL for "DB down". */
  databaseUrl?: string;
}

/**
 * The real AppModule (logger, filter, guard) plus the test-only routes.
 *
 * Reading logs: nestjs-pino keeps one root logger per process, built from the
 * first app's settings. Only the first app created in a test file writes to
 * its `logs`; a test that reads logs must be the only app in its file
 * (Vitest runs each file in its own worker).
 */
export async function createTestApp(
  options: TestAppOptions = {},
): Promise<TestApp> {
  const logs = new MemoryLogs();
  const config = configSchema.parse({
    NODE_ENV: "test",
    ROLE: "web",
    DATABASE_URL: options.databaseUrl ?? requireTestDatabaseUrl(),
  });
  const moduleRef = await Test.createTestingModule({
    imports: [
      AppModule.forRoot(config, { logging: { destination: logs } }),
      TestRoutesModule,
    ],
  }).compile();
  // Nest types its options as classes, but a plain object is its documented usage.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    bufferLogs: true,
  });
  configureWebApp(app);
  await app.init();
  return { app, logs };
}
