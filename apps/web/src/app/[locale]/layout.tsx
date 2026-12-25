import { Inter, Noto_Sans_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";

import { AppHeader } from "@/features/app-shell";
import { directionOf, routing } from "@/i18n/routing";
import { DirectionProvider } from "@/shared/ui/atoms/direction";

import "../globals.css";

// Self-hosted by next/font: downloaded at build time, served from our domain.
// Placeholders until the final font is chosen.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
const notoSansArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-sans-arabic",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
}: LayoutProps<"/[locale]">) {
  // From the [locale] root param, validated in src/i18n/request.ts.
  const locale = await getLocale();
  const dir = directionOf(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${inter.variable} ${notoSansArabic.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <DirectionProvider dir={dir}>
          <NextIntlClientProvider>
            <AppHeader />
            {children}
          </NextIntlClientProvider>
        </DirectionProvider>
      </body>
    </html>
  );
}
