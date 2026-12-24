import { type DynamicModule, Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";

import { AuthGuard } from "./common/auth/auth.guard.js";
import { DatabaseModule } from "./common/database/database.module.js";
import { ProblemDetailsFilter } from "./common/errors/problem-details.filter.js";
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
        DatabaseModule.forRoot(config),
        LoggingModule.forRoot(config, options.logging),
        HealthModule,
      ],
      providers: [
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        // Deny by default: routes need @Public() to skip authentication.
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    };
  }
}
