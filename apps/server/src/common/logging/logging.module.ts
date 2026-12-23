import { randomUUID } from "node:crypto";

import { type DynamicModule, Module } from "@nestjs/common";
import { LoggerModule, type Params } from "nestjs-pino";
import type { DestinationStream } from "pino";
import type { Options } from "pino-http";

import type { AppConfig } from "../../config/config.schema.js";
import { getRequestId } from "../request-context/request-context.js";
import { buildRedactPaths } from "./redact-paths.js";

export interface LoggingOptions {
  /** Where log lines go. Only tests set it, to read the lines back. */
  destination?: DestinationStream;
}

function buildPinoHttpOptions(config: AppConfig): Options {
  const options: Options = {
    level: "info",
    // The request id middleware runs first and has already picked the id.
    genReqId: () => getRequestId() ?? randomUUID(),
    // Logs written inside a request get `request_id` instead of the whole req.
    quietReqLogger: true,
    customAttributeKeys: { reqId: "request_id" },
    redact: { paths: buildRedactPaths(), censor: "[REDACTED]" },
  };
  if (config.NODE_ENV === "development") {
    // Human-readable logs locally; JSON everywhere else.
    options.transport = { target: "pino-pretty" };
  }
  return options;
}

/** Pino as the application logger, for both the web server and the worker. */
@Module({})
export class LoggingModule {
  static forRoot(
    config: AppConfig,
    options: LoggingOptions = {},
  ): DynamicModule {
    const pinoHttp = buildPinoHttpOptions(config);
    const params: Params = {
      pinoHttp:
        options.destination === undefined
          ? pinoHttp
          : [pinoHttp, options.destination],
    };
    return {
      module: LoggingModule,
      imports: [LoggerModule.forRoot(params)],
      exports: [LoggerModule],
    };
  }
}
