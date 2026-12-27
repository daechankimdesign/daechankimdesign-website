"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TranslationReveal } from "@/components/TranslationReveal";
import { translatePage } from "@/app/actions/translate";
import type { ContentType, TranslationState } from "@/lib/mdx";
import {
  usePublishTranslationNotice,
  type NoticeStatus,
} from "@/lib/translationNotice";
import type { TranslationProgress } from "@/lib/translationProgress";

const POLL_MS = 8000;
const MAX_POLLS = 30;
const PROGRESS_POLL_MS = 1500;
// Translation can only be triggered when App Check is configured.
const configured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY);

/**
 * Tells a ko/es reader that some or all of a page is still in English, and lets
 * them translate it. The result is stored, so later visitors get it at once.
 * The language island in the top bar shows the message, and the finished
 * translation streams into the page.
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
  const router = useRouter();
  const [status, setStatus] = useState<NoticeStatus>("idle");
  const [progress, setProgress] = useState<TranslationProgress | null>(null);
  const complete = state === "complete";
  // Still on the page, and still without its translation.
  const waiting = useRef(true);
  useEffect(() => {
    waiting.current = !complete;
    return () => {
      waiting.current = false;
    };
  }, [complete]);

  useEffect(() => {
    if (status !== "busy" || complete) return;
    const query = new URLSearchParams({ type, slug, locale });
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/translation-progress?${query}`);
        const { progress } = (await res.json()) as {
          progress: TranslationProgress | null;
        };
        // Null before it starts and after it is stored; keep the last one then.
        if (!stopped && progress) setProgress(progress);
      } catch {
        // The translation goes on without it.
      }
      if (!stopped) timer = setTimeout(poll, PROGRESS_POLL_MS);
    };
    timer = setTimeout(poll, PROGRESS_POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [status, complete, type, slug, locale]);

  const translate = async () => {
    setProgress(null);
    setStatus("busy");
    try {
      // Firebase is large and only this button needs it, so it loads on click.
      const [{ getAppCheckToken }, { ensureAnonymousIdToken }] = await Promise.all([
        import("@/lib/firebase/client"),
        import("@/lib/firebase/auth"),
      ]);
      // Repeats while another visitor's request is running, and until the
      // refreshed page arrives with the translation: a second server can
      // hold the English version for up to a minute.
      for (let i = 0; i < MAX_POLLS && waiting.current; i++) {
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
      if (waiting.current) setStatus("error");
    } catch {
      setStatus("error");
    }
  };

  usePublishTranslationNotice(
    complete
      ? null
      : {
          id: `${slug}:${locale}`,
          state,
          status,
          progress,
          onTranslate: configured ? translate : undefined,
        },
  );
  return <TranslationReveal translated={complete} />;
}
