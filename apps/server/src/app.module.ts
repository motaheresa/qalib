import { type DynamicModule, Module } from "@nestjs/common";

import {
  LoggingModule,
  type LoggingOptions,
} from "./common/logging/logging.module.js";
import { ConfigModule } from "./config/config.module.js";
import type { AppConfig } from "./config/config.schema.js";
import { HealthModule } from "./modules/health/health.module.js";

export interface AppModuleOptions {
  logging?: LoggingOptions;
}

/** Root module of the HTTP server (ROLE=web). */
@Module({})
export class AppModule {
  static forRoot(
    config: AppConfig,
    options: AppModuleOptions = {},
  ): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        LoggingModule.forRoot(config, options.logging),
        HealthModule,
      ],
    };
  }
}
