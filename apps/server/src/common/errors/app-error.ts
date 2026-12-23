import {
  ERROR_CODES,
  type ErrorCode,
  type ErrorDefinition,
  type FieldError,
} from "@qalib/contracts";

/**
 * An expected error that services throw on purpose (not found, conflict, …).
 * The global exception filter turns it into an RFC 9457 problem response.
 *
 * The code comes from the ERROR_CODES table in @qalib/contracts, which also
 * fixes its status and title:
 *   throw new AppError(ERROR_CODES.CONFLICT, "A template with this name exists.");
 * A new code is added to that table first.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly title: string;
  /** Human-readable explanation of this occurrence. Safe to show to clients. */
  readonly detail: string | undefined;

  constructor(error: ErrorDefinition<ErrorCode>, detail?: string) {
    super(detail ?? error.title);
    this.name = "AppError";
    this.status = error.status;
    this.code = error.code;
    this.title = error.title;
    this.detail = detail;
  }
}

/** Invalid input: 422 VALIDATION_FAILED with one entry per invalid field. */
export class ValidationError extends AppError {
  readonly errors: FieldError[];

  constructor(errors: FieldError[]) {
    super(
      ERROR_CODES.VALIDATION_FAILED,
      "The request contains invalid fields.",
    );
    this.name = "ValidationError";
    this.errors = errors;
  }
}
