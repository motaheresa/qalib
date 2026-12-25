import { REQUEST_ID_HEADER, resolveRequestId } from "@qalib/contracts";
import type { NextFunction, Request, Response } from "express";

import { runWithRequestContext } from "./request-context.js";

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
