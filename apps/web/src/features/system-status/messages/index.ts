import ar from "./ar.json";
import en from "./en.json";

/** Arabic is typed as English: a missing key fails typecheck. */
export const systemStatusMessages: { en: typeof en; ar: typeof en } = {
  en,
  ar,
};
