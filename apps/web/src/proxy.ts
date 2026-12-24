import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";

/**
 * Locale routing (Next 16's request proxy, formerly middleware). A path
 * without a locale redirects to one: the NEXT_LOCALE cookie if the user
 * picked a language, otherwise Accept-Language, otherwise English.
 */
export default createMiddleware(routing);

export const config = {
  // Everything except the API, Next internals and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
