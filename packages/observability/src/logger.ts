import {
  type DestinationStream,
  type Logger,
  type LoggerOptions,
  pino,
} from "pino";

import { buildRedactPaths } from "./redact-paths.js";

/**
 * Pretty logs only when NODE_ENV is exactly "development". Missing, invalid
 * or any other value means JSON, so production log tools can always parse it.
 */
export function isPrettyLogging(nodeEnv: string | undefined): boolean {
  return nodeEnv === "development";
}

/**
 * The one Pino setup for every Qalib process: the server (through nestjs-pino,
 * and before Nest starts), and the web app's Next server. JSON with secrets
 * redacted; pretty only in development.
 */
export function buildPinoOptions(pretty: boolean): LoggerOptions {
  return {
    level: "info",
    redact: { paths: buildRedactPaths(), censor: "[REDACTED]" },
    // Human-readable logs locally; JSON everywhere else.
    ...(pretty && { transport: { target: "pino-pretty" } }),
  };
}

export interface CreateLoggerOptions {
  pretty: boolean;
  /** Where log lines go (JSON). Only tests set it, to read the lines back. */
  destination?: DestinationStream;
}

/** A Pino logger with the shared setup. */
export function createLogger(options: CreateLoggerOptions): Logger {
  return options.destination === undefined
    ? pino(buildPinoOptions(options.pretty))
    : pino(buildPinoOptions(false), options.destination);
}

export { buildRedactPaths } from "./redact-paths.js";
