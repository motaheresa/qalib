import { randomUUID } from "node:crypto";

import type { NextFunction, Request, Response } from "express";

import { runWithRequestContext } from "./request-context.js";

export const REQUEST_ID_HEADER = "X-Request-Id";

// Only short, header-safe ids from the client (or nginx) are trusted.
const VALID_REQUEST_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Reuses a valid incoming X-Request-Id, or generates a new one. */
export function resolveRequestId(incoming: string | undefined): string {
  return incoming !== undefined && VALID_REQUEST_ID.test(incoming)
    ? incoming
    : randomUUID();
}

/**
 * Express middleware, registered before every other middleware: it picks the
 * request id, returns it in the response header (errors included, since the
 * header is set before anything can fail), and runs the rest of the request
 * inside the request context so any code can read it with getRequestId().
 */
export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const requestId = resolveRequestId(req.get(REQUEST_ID_HEADER));
  res.setHeader(REQUEST_ID_HEADER, requestId);
  runWithRequestContext({ requestId }, next);
}
