import { appShellMessages } from "@/features/app-shell";

import type { Locale } from "./routing";

/**
 * Every feature's messages, merged per locale under the feature's namespace.
 * Each feature types its Arabic messages as its English ones, so a key
 * missing in one language fails typecheck there.
 */
export const messages = {
  en: {
    AppShell: appShellMessages.en,
  },
  ar: {
    AppShell: appShellMessages.ar,
  },
} satisfies Record<Locale, unknown>;

export type Messages = (typeof messages)["en"];
