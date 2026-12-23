import { STATUS_CODES } from "node:http";

import {
  ERROR_CODES,
  FALLBACK_CLIENT_ERROR_CODE,
  type ProblemCode,
} from "@qalib/contracts";

/** The only `detail` a 5xx response ever shows: the real error stays in logs. */
export const INTERNAL_ERROR_DETAIL = "An unexpected error occurred.";

interface StatusInfo {
  code: ProblemCode;
  title: string;
}

/** ERROR_CODES looked up by HTTP status (each status has one code). */
const CODES_BY_STATUS = new Map<number, StatusInfo>(
  Object.values(ERROR_CODES).map((error) => [
    error.status,
    { code: error.code, title: error.title },
  ]),
);

/** Code and title for an HTTP status that has no AppError behind it. */
export function statusInfo(status: number): StatusInfo {
  if (status >= 500) {
    const { code, title } = ERROR_CODES.INTERNAL_ERROR;
    return { code, title };
  }
  const known = CODES_BY_STATUS.get(status);
  if (known) {
    return known;
  }
  return {
    code: FALLBACK_CLIENT_ERROR_CODE,
    title: STATUS_CODES[status] ?? "Client Error",
  };
}
