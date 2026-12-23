export interface AppErrorOptions {
  /** HTTP status code, e.g. 404. */
  status: number;
  /** Stable, UPPER_SNAKE_CASE code clients can rely on, e.g. TEMPLATE_NOT_FOUND. */
  code: string;
  /** Short, human-readable summary of the problem type. */
  title: string;
  /** Human-readable explanation of this occurrence. Safe to show to clients. */
  detail?: string;
}

/**
 * An expected error that services throw on purpose (not found, conflict, …).
 * The global exception filter turns it into an RFC 9457 problem response.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly title: string;
  readonly detail: string | undefined;

  constructor(options: AppErrorOptions) {
    super(options.detail ?? options.title);
    this.name = "AppError";
    this.status = options.status;
    this.code = options.code;
    this.title = options.title;
    this.detail = options.detail;
  }
}

export interface FieldError {
  /** Path of the invalid field, e.g. "items.0.name". Empty for the whole body. */
  field: string;
  /** Stable, UPPER_SNAKE_CASE reason, e.g. INVALID_TYPE. */
  code: string;
  message: string;
}

/** Invalid input: 422 VALIDATION_FAILED with one entry per invalid field. */
export class ValidationError extends AppError {
  readonly errors: FieldError[];

  constructor(errors: FieldError[]) {
    super({
      status: 422,
      code: "VALIDATION_FAILED",
      title: "Unprocessable Content",
      detail: "The request contains invalid fields.",
    });
    this.name = "ValidationError";
    this.errors = errors;
  }
}
