"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { TranslationState } from "@/lib/mdx";
import type { TranslationProgress } from "@/lib/translationProgress";

// Cross-component signal, like navHover: the page knows whether it is translated,
// and the language island in the top bar (outside the page) shows the message.

export type NoticeStatus = "idle" | "busy" | "done" | "limited" | "error";

/** How long the island shows a finished translation: the last checks, then a pause. */
const DONE_MS = 2400;

export type Notice = {
  /** A new id opens the island again. */
  id: string;
  state: TranslationState;
  status: NoticeStatus;
  /** While busy, once known. */
  progress?: TranslationProgress | null;
  /** Without it there is no button. */
  onTranslate?: () => void;
};

let current: Notice | null = null;
const listeners = new Set<() => void>();

function publish(next: Notice | null) {
  if (next === current) return;
  current = next;
  for (const l of listeners) l();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Page side: shows `notice` in the language island until it is null or the page is
 * left. A translation that was running and is now null has finished, and stays a
 * moment longer as "done".
 */
export function usePublishTranslationNotice(notice: Notice | null) {
  const last = useRef<Notice | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const before = last.current;
    last.current = notice;
    if (notice) {
      clearTimeout(timer.current);
      publish(notice);
    } else if (before?.status === "busy") {
      publish({ ...before, status: "done" });
      timer.current = setTimeout(() => publish(null), DONE_MS);
    }
  });
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      publish(null);
    },
    [],
  );
}

/** Whether the page has a message, which the island opens by itself. */
export const hasTranslationNotice = () => current !== null;

/** Island side. */
export const useTranslationNotice = () =>
  useSyncExternalStore(subscribe, () => current, () => null);
