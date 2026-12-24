import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import { ERROR_CODES, type ProblemDetails } from "@qalib/contracts";
import type { Request, Response } from "express";

import { captureUnexpectedError } from "../observability/sentry.js";
import { getRequestId } from "../request-context/request-context.js";
import { REQUEST_ID_HEADER } from "../request-context/request-id.middleware.js";
import { AppError, ValidationError } from "./app-error.js";
import { INTERNAL_ERROR_DETAIL, statusInfo } from "./problem-details.js";

type Problem = Omit<ProblemDetails, "type" | "instance" | "request_id">;

/** The client-safe message of a Nest HttpException (4xx only). */
function httpExceptionDetail(exception: HttpException): string | undefined {
  const response = exception.getResponse();
  if (typeof response === "string") {
    return response;
  }
  const message = (response as { message?: unknown }).message;
  if (typeof message === "string") {
    return message;
  }
  if (Array.isArray(message)) {
    return message.map(String).join("; ");
  }
  return undefined;
}

function toProblem(exception: unknown): Problem {
  if (exception instanceof AppError) {
    const problem: Problem = {
      title: exception.title,
      status: exception.status,
      code: exception.code,
    };
    if (exception.detail !== undefined) {
      problem.detail = exception.detail;
    }
    if (exception instanceof ValidationError) {
      problem.errors = exception.errors;
    }
    return problem;
  }
  if (exception instanceof HttpException && exception.getStatus() < 500) {
    const status = exception.getStatus();
    const problem: Problem = { ...statusInfo(status), status };
    const detail = httpExceptionDetail(exception);
    if (detail !== undefined) {
      problem.detail = detail;
    }
    return problem;
  }
  // Anything else is a bug: never leak its message or stack to the client.
  const { code, status, title } = ERROR_CODES.INTERNAL_ERROR;
  return { code, status, title, detail: INTERNAL_ERROR_DETAIL };
}

/**
 * Turns every error into an RFC 9457 response (application/problem+json):
 * AppError and Nest's HttpExceptions keep their status, anything else becomes
 * a generic 500 INTERNAL_ERROR, with the real error only in the logs.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const problem = toProblem(exception);
    const requestId =
      getRequestId() ?? response.getHeader(REQUEST_ID_HEADER)?.toString();
    if (problem.code === ERROR_CODES.INTERNAL_ERROR.code) {
      // Unexpected (a bug): log it and report it.
      this.logger.error(exception);
      captureUnexpectedError(exception, requestId);
    } else if (problem.status >= 500) {
      // A deliberate 5xx (e.g. SERVICE_UNAVAILABLE while the database is
      // down): a warning, not a report; readiness probes would flood Sentry.
      this.logger.warn(`${problem.code}: ${problem.detail ?? problem.title}`);
    }
    const body: ProblemDetails = {
      type: "about:blank",
      ...problem,
      instance: request.originalUrl.split("?")[0] ?? request.originalUrl,
    };
    if (requestId !== undefined) {
      body.request_id = requestId;
    }

    if (problem.status === 401) {
      // RFC 9110: a 401 must say how to authenticate.
      response.setHeader("WWW-Authenticate", "Bearer");
    }
    response.status(problem.status).type("application/problem+json").json(body);
  }
}
