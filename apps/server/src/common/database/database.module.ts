import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";

import type { AppConfig } from "../../config/config.schema.js";

/** Injection token for the Drizzle client: `@Inject(DATABASE) db: Database`. */
export const DATABASE = Symbol("DATABASE");
/** Injection token for the underlying pg pool (shutdown, tests). */
export const DATABASE_POOL = Symbol("DATABASE_POOL");

/**
 * The Drizzle client. No schema is passed: common must not import module
 * schemas, so modules query with the tables they import themselves.
 */
export type Database = NodePgDatabase;

const logger = new Logger("Database");

export function createPool(config: AppConfig): pg.Pool {
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL,
    max: config.DATABASE_POOL_MAX,
    connectionTimeoutMillis: config.DATABASE_ACQUIRE_TIMEOUT_MS,
    idleTimeoutMillis: config.DATABASE_IDLE_TIMEOUT_MS,
    // Sent to Postgres when each connection starts.
    statement_timeout: config.DATABASE_STATEMENT_TIMEOUT_MS,
    idle_in_transaction_session_timeout:
      config.DATABASE_IDLE_IN_TRANSACTION_TIMEOUT_MS,
  });
  // An idle connection can fail (e.g. Postgres restarts). Without a listener
  // that error would crash the process; the pool replaces the connection.
  pool.on("error", (error) => {
    logger.error(error);
  });
  return pool;
}

/** Closes the pool when the app closes (inside the shutdown coordinator). */
@Injectable()
class DatabasePoolCloser implements OnApplicationShutdown {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {}

  async onApplicationShutdown(): Promise<void> {
    if (!this.pool.ended) {
      await this.pool.end();
    }
  }
}

/** One pg pool per process, shared by the whole app through DI. */
@Module({})
export class DatabaseModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [
        { provide: DATABASE_POOL, useFactory: () => createPool(config) },
        {
          provide: DATABASE,
          inject: [DATABASE_POOL],
          useFactory: (pool: pg.Pool): Database =>
            drizzle({ client: pool, casing: "snake_case" }),
        },
        DatabasePoolCloser,
      ],
      exports: [DATABASE, DATABASE_POOL],
    };
  }
}
