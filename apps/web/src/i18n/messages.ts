import { appShellMessages } from "@/features/app-shell";
import { systemStatusMessages } from "@/features/system-status";

import type { Locale } from "./routing";

/**
 * Every feature's messages, merged per locale under the feature's namespace.
 * Each feature types its Arabic messages as its English ones, so a key
 * missing in one language fails typecheck there.
 */
export const messages = {
  en: {
    AppShell: appShellMessages.en,
    SystemStatus: systemStatusMessages.en,
  },
  ar: {
    AppShell: appShellMessages.ar,
    SystemStatus: systemStatusMessages.ar,
  },
} satisfies Record<Locale, unknown>;

export type Messages = (typeof messages)["en"];
