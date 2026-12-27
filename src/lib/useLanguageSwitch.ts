"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

// The router does not carry a hash across languages reliably: the redirect behind
// a switch to English ("/en/x" to "/x") drops it, and Next's route cache can
// double it or bring back an old one. The hash at the time of the switch is kept
// here, outside React, and restored exactly when the new locale commits.
let pendingHash: string | null = null;

export type LanguageSwitch = {
  locale: Locale;
  switchTo: (next: Locale) => void;
};

/**
 * Switches the page's language in place: same path, query, hash, and scroll
 * position. Translating a page's content is separate; see TranslationNotice.
 */
export function useLanguageSwitch(): LanguageSwitch {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (pendingHash !== null && window.location.hash !== pendingHash) {
      const { pathname: path, search } = window.location;
      window.history.replaceState(null, "", `${path}${search}${pendingHash}`);
    }
    pendingHash = null;
  }, [locale]);

  // Slugs are never translated, so the locale-stripped pathname is reused
  // verbatim and only the prefix changes. The query and hash are read at call
  // time: the board filter and the section links write them with replaceState.
  const switchTo = (next: Locale) => {
    if (next === locale) return;
    const { search, hash } = window.location;
    pendingHash = hash;
    // Remember the choice, or detect.ts would send an English page back.
    document.cookie = `NEXT_LOCALE=${next}; path=/; samesite=lax`;
    router.replace(`${pathname}${search}${hash}`, {
      locale: next,
      scroll: false,
    });
  };

  return { locale, switchTo };
}
