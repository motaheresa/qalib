import { REQUEST_ID_HEADER, resolveRequestId } from "@qalib/contracts";
import type { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";

const handleLocaleRouting = createMiddleware(routing);

/**
 * Next's request proxy (formerly middleware), for every page request:
 * - Request id: keeps a safe incoming X-Request-Id (same rule as the API
 *   server) or makes a new one. It's set on the request, so server
 *   components read it and forward it to Nest, and on the response.
 * - Locale routing: a path without a locale redirects to one: the
 *   NEXT_LOCALE cookie if the user picked a language, otherwise
 *   Accept-Language, otherwise English.
 */
export default function proxy(request: NextRequest): NextResponse {
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
  // next-intl passes a copy of these headers on to the app.
  request.headers.set(REQUEST_ID_HEADER, requestId);
  const response = handleLocaleRouting(request);
  response.headers.set(REQUEST_ID_HEADER, requestId);
  return response;
}

export const config = {
  // Everything except the API, Next internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
