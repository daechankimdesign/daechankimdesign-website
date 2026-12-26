/** "Last Updated" = the static build/deploy date, in Eastern time (these pages are
 *  statically rendered, so new Date() is the build moment). Redeploying after a
 *  code change refreshes it. Format: "July 12, 2026" in English. */
export const lastUpdated = (locale: string) =>
  new Intl.DateTimeFormat(locale, {
    timeZone: "America/New_York",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
