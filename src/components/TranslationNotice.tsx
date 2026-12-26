"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { translatePage } from "@/app/actions/translate";
import { getAppCheckToken, isTranslationConfigured } from "@/lib/firebase/client";
import { ensureAnonymousIdToken } from "@/lib/firebase/auth";
import type { ContentType, TranslationState } from "@/lib/mdx";

const POLL_MS = 8000;
const MAX_POLLS = 30;

/**
 * Tells a ko/es reader that some or all of a page is still in English, and lets
 * them translate it. The result is stored, so later visitors get it at once.
 * Renders nothing once the page is fully translated.
 */
export function TranslationNotice({
  type,
  slug,
  locale,
  state,
}: {
  type: ContentType;
  slug: string;
  locale: string;
  state: TranslationState;
}) {
  const t = useTranslations("Translation");
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "busy" | "limited" | "error">(
    "idle",
  );
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  if (state === "complete") return null;

  const translate = async () => {
    setStatus("busy");
    try {
      // Repeats while another visitor's request is running, and until the
      // refreshed page arrives and unmounts this notice: a second server can
      // hold the English version for up to a minute.
      for (let i = 0; i < MAX_POLLS && mounted.current; i++) {
        const [appCheckToken, idToken] = await Promise.all([
          getAppCheckToken(),
          ensureAnonymousIdToken(),
        ]);
        const result = await translatePage({
          type, slug, locale, appCheckToken, idToken,
        });
        if (result.status === "limited" || result.status === "error") {
          return setStatus(result.status);
        }
        if (result.status === "complete") router.refresh();
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      }
      if (mounted.current) setStatus("error");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="text-note mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-md border border-hairline bg-surface-subtle px-4 py-3 text-fg-muted">
      <p role="status">
        {status === "idle"
          ? t(state === "partial" ? "outdated" : "untranslated")
          : t(status)}
      </p>
      {isTranslationConfigured() && (status === "idle" || status === "error") ? (
        <button
          type="button"
          onClick={translate}
          className="text-fg underline underline-offset-4"
        >
          {t("action")}
        </button>
      ) : null}
    </div>
  );
}
