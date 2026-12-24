/**
 * The API's error contract (RFC 9457 problem details), shared by the server
 * and the web app.
 */

interface ErrorCodeSpec {
  status: number;
  title: string;
}

export type ErrorDefinition<Code extends string = string> = ErrorCodeSpec & {
  code: Code;
};

/** Adds each entry's own key as its `code`, so the table has no duplication. */
function defineErrorCodes<Table extends Record<string, ErrorCodeSpec>>(
  table: Table,
): { readonly [Code in keyof Table & string]: ErrorDefinition<Code> } {
  return Object.fromEntries(
    Object.entries(table).map(([code, spec]) => [code, { code, ...spec }]),
  ) as { readonly [Code in keyof Table & string]: ErrorDefinition<Code> };
}

/**
 * Every error code the API returns, with its HTTP status and title.
 * A new code is added here first, so the web app knows about it too.
 * Titles follow RFC 9110.
 */
export const ERROR_CODES = defineErrorCodes({
  BAD_REQUEST: { status: 400, title: "Bad Request" },
  UNAUTHENTICATED: { status: 401, title: "Unauthorized" },
  FORBIDDEN: { status: 403, title: "Forbidden" },
  NOT_FOUND: { status: 404, title: "Not Found" },
  METHOD_NOT_ALLOWED: { status: 405, title: "Method Not Allowed" },
  CONFLICT: { status: 409, title: "Conflict" },
  PAYLOAD_TOO_LARGE: { status: 413, title: "Content Too Large" },
  UNSUPPORTED_MEDIA_TYPE: { status: 415, title: "Unsupported Media Type" },
  VALIDATION_FAILED: { status: 422, title: "Unprocessable Content" },
  TOO_MANY_REQUESTS: { status: 429, title: "Too Many Requests" },
  INTERNAL_ERROR: { status: 500, title: "Internal Server Error" },
  SERVICE_UNAVAILABLE: { status: 503, title: "Service Unavailable" },
});

export type ErrorCode = keyof typeof ERROR_CODES;

/**
 * Code for a 4xx status that has no entry in ERROR_CODES (e.g. 418). Its status
 * and title come from the response itself, so it is not in the table.
 */
export const FALLBACK_CLIENT_ERROR_CODE = "HTTP_ERROR";

/** Every `code` a problem response can carry. */
export type ProblemCode = ErrorCode | typeof FALLBACK_CLIENT_ERROR_CODE;

/** One invalid field in a 422 VALIDATION_FAILED response. */
export interface FieldError {
  /** Path of the invalid field, e.g. "items.0.name". Empty for the whole body. */
  field: string;
  /** Stable, UPPER_SNAKE_CASE reason, e.g. INVALID_TYPE. */
  code: string;
  message: string;
}

/** RFC 9457 problem details, plus our own `code`, `request_id` and `errors`. */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
  code: ProblemCode;
  request_id?: string;
  errors?: FieldError[];
}
