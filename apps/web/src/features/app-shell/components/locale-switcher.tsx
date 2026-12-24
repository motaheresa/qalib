"use client";

import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Links to the current page in each language. Picking one sets the cookie. */
export function LocaleSwitcher() {
  const t = useTranslations("AppShell.localeSwitcher");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className="flex gap-3 text-sm">
      {routing.locales.map((locale) =>
        locale === current ? (
          <span key={locale} aria-current="true" className="font-medium">
            {t(locale)}
          </span>
        ) : (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            lang={locale}
            hrefLang={locale}
            className="text-muted-foreground underline-offset-4 hover:underline"
          >
            {t(locale)}
          </Link>
        ),
      )}
    </nav>
  );
}
