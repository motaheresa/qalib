import { STATUS_CODES } from "node:http";

import type { FieldError } from "./app-error.js";

/** RFC 9457 problem details, plus our own `code`, `request_id` and `errors`. */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
  code: string;
  request_id?: string;
  errors?: FieldError[];
}

interface StatusInfo {
  code: string;
  title: string;
}

/** Stable codes for the HTTP errors Nest (or a framework) can raise. */
const KNOWN_STATUSES: Record<number, StatusInfo> = {
  400: { code: "BAD_REQUEST", title: "Bad Request" },
  401: { code: "UNAUTHENTICATED", title: "Unauthorized" },
  403: { code: "FORBIDDEN", title: "Forbidden" },
  404: { code: "NOT_FOUND", title: "Not Found" },
  405: { code: "METHOD_NOT_ALLOWED", title: "Method Not Allowed" },
  409: { code: "CONFLICT", title: "Conflict" },
  413: { code: "PAYLOAD_TOO_LARGE", title: "Content Too Large" },
  415: { code: "UNSUPPORTED_MEDIA_TYPE", title: "Unsupported Media Type" },
  422: { code: "VALIDATION_FAILED", title: "Unprocessable Content" },
  429: { code: "TOO_MANY_REQUESTS", title: "Too Many Requests" },
};

export const INTERNAL_ERROR: StatusInfo & { status: number; detail: string } = {
  status: 500,
  code: "INTERNAL_ERROR",
  title: "Internal Server Error",
  detail: "An unexpected error occurred.",
};

/** Code and title for an HTTP status that has no AppError behind it. */
export function statusInfo(status: number): StatusInfo {
  const known = KNOWN_STATUSES[status];
  if (known) {
    return known;
  }
  if (status >= 400 && status < 500) {
    return {
      code: "HTTP_ERROR",
      title: STATUS_CODES[status] ?? "Client Error",
    };
  }
  return { code: INTERNAL_ERROR.code, title: INTERNAL_ERROR.title };
}
