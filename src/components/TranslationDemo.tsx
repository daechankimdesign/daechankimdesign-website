"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { TranslationReveal } from "@/components/TranslationReveal";
import {
  usePublishTranslationNotice,
  type NoticeStatus,
} from "@/lib/translationNotice";
import type { TranslationProgress } from "@/lib/translationProgress";

/** One step or one text; the real thing takes far longer. */
const TICK_MS = 250;

const SCENARIOS = {
  new: "Not translated yet",
  outdated: "English changed later",
  error: "Fails, then works",
  limited: "Daily limit reached",
} as const;
type Scenario = keyof typeof SCENARIOS;

/**
 * Plays the visitor's side of translation with saved text: no Gemini request, no
 * database, no daily limit. Nothing is kept, so a reload, a language switch, or
 * "Start over" brings the first state back.
 */
export function TranslationDemo({
  english,
  outdated,
  translated,
  textCount,
}: {
  english: ReactNode;
  /** Null on the English page, which has nothing to translate. */
  outdated: ReactNode | null;
  translated: ReactNode | null;
  textCount: number;
}) {
  const locale = useLocale();
  const [scenario, setScenario] = useState<Scenario>("new");
  const [status, setStatus] = useState<NoticeStatus>("idle");
  const [progress, setProgress] = useState<TranslationProgress | null>(null);
  const [done, setDone] = useState(false);
  const [run, setRun] = useState(0);
  const failed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const canTranslate = translated !== null;

  const startOver = (next: Scenario) => {
    clearTimeout(timer.current);
    failed.current = false;
    setScenario(next);
    setStatus("idle");
    setDone(false);
    setRun((n) => n + 1);
    window.scrollTo({ top: 0 });
  };

  const translate = () => {
    setStatus("busy");
    const total = scenario === "outdated" ? 1 : textCount;
    const plan: TranslationProgress[] = [
      { step: "read", done: 0, total },
      ...(["translate", "style"] as const).flatMap((step) =>
        Array.from({ length: total + 1 }, (_, done) => ({ step, done, total })),
      ),
      { step: "check", done: total, total },
      { step: "save", done: total, total },
    ];
    const tick = (i: number) => {
      const now = plan[i];
      if (!now) return setDone(true);
      if (scenario === "limited" && now.step === "translate") {
        return setStatus("limited");
      }
      if (scenario === "error" && now.step === "save" && !failed.current) {
        failed.current = true;
        return setStatus("error");
      }
      setProgress(now);
      timer.current = setTimeout(() => tick(i + 1), TICK_MS);
    };
    tick(0);
  };

  usePublishTranslationNotice(
    canTranslate && !done
      ? {
          id: `demo:${locale}:${run}`,
          state: scenario === "outdated" ? "partial" : "none",
          status,
          progress,
          onTranslate: translate,
        }
      : null,
  );

  const before = scenario === "outdated" ? outdated : english;

  return (
    <>
      <TranslationReveal translated={done} />
      {canTranslate ? (done ? translated : before) : english}

      {/* Presenter controls. Above the docked nav pill on a phone, beside it from
          `md` up. */}
      <div
        lang="en"
        role="group"
        aria-label="Demo controls"
        className="text-note fixed bottom-28 left-4 z-30 flex items-center gap-3 rounded-md border border-hairline bg-canvas px-3 py-2 text-fg-muted md:bottom-6 md:left-6"
      >
        {canTranslate ? (
          <>
            <select
              aria-label="Scenario"
              value={scenario}
              onChange={(e) => startOver(e.target.value as Scenario)}
              className="bg-canvas text-fg"
            >
              {Object.entries(SCENARIOS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => startOver(scenario)}
              className="text-fg underline underline-offset-4"
            >
              Start over
            </button>
          </>
        ) : (
          <p>Demo: switch to KO or ES in the top bar.</p>
        )}
      </div>
    </>
  );
}
