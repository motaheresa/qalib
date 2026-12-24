import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

import { LocaleSwitcher } from "./locale-switcher";

export function AppHeader() {
  const t = useTranslations("AppShell");

  return (
    <header className="flex items-center justify-between border-b px-6 py-4">
      <Link href="/" className="text-lg font-semibold">
        {t("appName")}
      </Link>
      <LocaleSwitcher />
    </header>
  );
}
