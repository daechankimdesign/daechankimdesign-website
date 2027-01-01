"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { usePathname, useRouterInPlace } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { beginLanguageSwitch, endLanguageSwitch } from "./languageSwitch";

// The router does not carry a hash across languages reliably: the redirect behind
// a switch to English ("/en/x" to "/x") drops it, and Next's route cache can
// double it or bring back an old one. The hash at the time of the switch is kept
// here, outside React, and restored exactly when the new locale commits.
let pendingHash: string | null = null;

export type LanguageSwitch = {
  /** The page's language, or the one just chosen while its page is on the way. */
  locale: Locale;
  switchTo: (next: Locale) => void;
};

/**
 * Switches the page's language in place: same path, query, hash, and scroll
 * position, with nothing playing its entrance again (see languageSwitch.ts). Translating a page's content is separate; see TranslationNotice.
 */
export function useLanguageSwitch(): LanguageSwitch {
  const pageLocale = useLocale() as Locale;
  const router = useRouterInPlace();
  const pathname = usePathname();
  // Nothing covers the page while the new one loads, so the control answers at once.
  const [chosen, setChosen] = useState<{ locale: Locale; on: string } | null>(null);
  const locale = chosen?.on === pathname ? chosen.locale : pageLocale;

  useEffect(() => {
    if (pendingHash !== null && window.location.hash !== pendingHash) {
      const { pathname: path, search } = window.location;
      window.history.replaceState(null, "", `${path}${search}${pendingHash}`);
    }
    pendingHash = null;
  }, [pageLocale]);

  // Slugs are never translated, so the locale-stripped pathname is reused
  // verbatim and only the prefix changes. The query and hash are read at call
  // time: the board filter and the section links write them with replaceState.
  const switchTo = (next: Locale) => {
    if (next === locale) return;
    const { search, hash } = window.location;
    pendingHash = hash;
    setChosen({ locale: next, on: pathname });
    // Back to the language of the page while another was loading: nothing to rebuild.
    if (next === pageLocale) endLanguageSwitch();
    else beginLanguageSwitch();
    // Remember the choice, or detect.ts would send an English page back.
    document.cookie = `NEXT_LOCALE=${next}; path=/; samesite=lax`;
    router.replace(`${pathname}${search}${hash}`, {
      locale: next,
      scroll: false,
    });
  };

  return { locale, switchTo };
}
