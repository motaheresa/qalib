import { type DynamicModule, Module } from "@nestjs/common";

import { ConfigModule } from "./config/config.module.js";
import type { AppConfig } from "./config/config.schema.js";
import { HealthModule } from "./modules/health/health.module.js";

/** Root module of the HTTP server (ROLE=web). */
@Module({})
export class AppModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [ConfigModule.forRoot(config), HealthModule],
    };
  }
}
