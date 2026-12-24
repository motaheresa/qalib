import { type DynamicModule, Module } from "@nestjs/common";

import { DatabaseModule } from "./common/database/database.module.js";
import { LoggingModule } from "./common/logging/logging.module.js";
import { ConfigModule } from "./config/config.module.js";
import type { AppConfig } from "./config/config.schema.js";
import { WorkerService } from "./worker.service.js";

/** Root module of the background worker (ROLE=worker). No HTTP server. */
@Module({})
export class WorkerModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: WorkerModule,
      imports: [
        ConfigModule.forRoot(config),
        LoggingModule.forRoot(config),
        DatabaseModule.forRoot(config),
      ],
      providers: [WorkerService],
    };
  }
}
