import type { PipeTransform } from "@nestjs/common";
import type { FieldError } from "@qalib/contracts";
import type { z } from "zod";

import { ValidationError } from "../errors/app-error.js";

/** Zod's issue code (e.g. "invalid_type") as our UPPER_SNAKE_CASE (INVALID_TYPE). */
function toErrorCode(zodCode: string): string {
  return zodCode.toUpperCase();
}

export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.map(String).join("."),
    code: toErrorCode(issue.code),
    message: issue.message,
  }));
}

/**
 * Validates and parses input with a Zod schema:
 * `@Body(new ZodValidationPipe(schema)) body: z.infer<typeof schema>`.
 * Invalid input becomes 422 VALIDATION_FAILED with one error per field.
 */
export class ZodValidationPipe<
  TSchema extends z.ZodType,
> implements PipeTransform<unknown, z.output<TSchema>> {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.output<TSchema> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new ValidationError(toFieldErrors(result.error));
    }
    return result.data;
  }
}
