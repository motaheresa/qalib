import ar from "./ar.json";
import en from "./en.json";

/** Arabic is typed as English: a missing key fails typecheck. */
export const appShellMessages: { en: typeof en; ar: typeof en } = { en, ar };
