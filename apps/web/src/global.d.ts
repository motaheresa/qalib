import type { Messages } from "./i18n/messages";
import type { Locale } from "./i18n/routing";

// Type-safe translations: useTranslations/getTranslations only accept keys
// that exist in the messages, and only the app's locales.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
