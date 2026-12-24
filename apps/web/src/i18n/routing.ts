import { defineRouting } from "next-intl/routing";

/** Every route has a locale prefix: /en/..., /ar/... */
export const routing = defineRouting({
  locales: ["en", "ar"],
  defaultLocale: "en",
  localePrefix: "always",
});

export type Locale = (typeof routing.locales)[number];

/** The text direction of a locale, for <html dir>. */
export function directionOf(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}
