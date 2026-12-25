import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";

import { messages } from "./messages";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale }) => {
  // `locale` is only set when a caller passes it explicitly (Route Handlers
  // and Server Actions, where root params don't work). Otherwise it comes
  // from the [locale] segment, and an unknown one is a 404.
  if (!locale) {
    const fromParams = await rootParams.locale();
    if (!hasLocale(routing.locales, fromParams)) {
      notFound();
    }
    locale = fromParams;
  }
  return { locale, messages: messages[locale] };
});
