"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { translatePage } from "@/app/actions/translate";
import { getAppCheckToken, isTranslationConfigured } from "@/lib/firebase/client";
import { ensureAnonymousIdToken } from "@/lib/firebase/auth";
import type { ContentType } from "@/lib/mdx";

const NOTICE_MS = 6000;

// The router does not carry a hash across languages reliably: the redirect behind
// a switch to English ("/en/x" to "/x") drops it, and Next's route cache can
// double it or bring back an old one. The hash at the time of the switch is kept
// here, outside React, and restored exactly when the new locale commits.
let pendingHash: string | null = null;

// next-intl's usePathname is locale-stripped, e.g. "/project/case-study/oria".
// Only detail pages carry a translatable (type, slug). Detail URLs are
// two-segment under /project: the sub-section maps to the on-disk content type.
const SEGMENT_TO_TYPE: Record<string, ContentType> = {
  "case-study": "projects",
  play: "sandbox",
};

function parseDetail(
  pathname: string,
): { type: ContentType; slug: string } | null {
  const match = pathname.match(/^\/project\/(case-study|play)\/([^/]+)\/?$/);
  if (!match) return null;
  const type = SEGMENT_TO_TYPE[match[1]];
  return type ? { type, slug: match[2] } : null;
}

export type LanguageSwitch = {
  locale: Locale;
  /** The language being translated to, while a request is in flight. */
  busy: Locale | null;
  /** What to tell the reader: a translation in progress, refused, or failed. */
  message: string | null;
  switchTo: (next: Locale) => void;
};

/**
 * Switches the page's language in place: same path, query, hash, and scroll
 * position. On a project page whose language is not English it first requests the
 * on-demand translation, when that is configured (see src/app/actions/translate.ts).
 *
 * Called once, in UniversalNav, so a request in flight survives the pill moving
 * between its top and bottom positions.
 */
export function useLanguageSwitch(): LanguageSwitch {
  const t = useTranslations("Language");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState<Locale | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(id);
  }, [notice]);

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
  const navigate = (next: Locale) => {
    const { search, hash } = window.location;
    pendingHash = hash;
    router.replace(`${pathname}${search}${hash}`, {
      locale: next,
      scroll: false,
    });
  };

  const switchTo = async (next: Locale) => {
    if (busy) return;
    setNotice(null);
    const detail = parseDetail(pathname);

    // Plain navigation for English, non-detail pages, or when translation isn't
    // configured (no App Check key): the page falls back to English content.
    if (
      next === routing.defaultLocale ||
      !detail ||
      !isTranslationConfigured()
    ) {
      if (next !== locale) navigate(next);
      return;
    }

    setBusy(next);
    try {
      const [appCheckToken, idToken] = await Promise.all([
        getAppCheckToken(),
        ensureAnonymousIdToken(),
      ]);
      const result = await translatePage({
        type: detail.type,
        slug: detail.slug,
        locale: next,
        appCheckToken,
        idToken,
      });

      if (result.status === "complete" || result.status === "pending") {
        // Navigate either way: complete shows the translation, pending shows the
        // English fallback with its notice.
        if (next !== locale) navigate(next);
        router.refresh();
      } else if (result.status === "rate_limited") {
        setNotice(t("rateLimited"));
      } else {
        setNotice(t("error"));
      }
    } catch {
      setNotice(t("error"));
    } finally {
      setBusy(null);
    }
  };

  return {
    locale,
    busy,
    message: busy ? t("translating") : notice,
    switchTo,
  };
}
