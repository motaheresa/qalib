import { type DynamicModule, Module } from "@nestjs/common";

import type { AppConfig } from "./config.schema.js";

/** Injection token for the validated config: `@Inject(APP_CONFIG)`. */
export const APP_CONFIG = Symbol("APP_CONFIG");

/** Makes the already-validated config available to every module. */
@Module({})
export class ConfigModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: ConfigModule,
      global: true,
      providers: [{ provide: APP_CONFIG, useValue: config }],
      exports: [APP_CONFIG],
    };
  }
}
