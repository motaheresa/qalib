import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

export function HomePage() {
  const t = useTranslations("AppShell.home");

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-6 py-12">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("description")}</p>
      <Link
        href="/status"
        className="text-primary underline-offset-4 hover:underline"
      >
        {t("statusLink")}
      </Link>
    </main>
  );
}
