import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SystemStatus } from "@/features/system-status";

// Live data: rendered on every request, never cached.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SystemStatus");
  return { title: t("title") };
}

export default function Page() {
  return <SystemStatus />;
}
