"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check } from "iconoir-react";
import { useTranslations } from "next-intl";
import { localeNames, routing } from "@/i18n/routing";
import type { LanguageSwitch } from "@/lib/useLanguageSwitch";
import { useNavDisclosure } from "@/lib/useNavDisclosure";
import { useReducedMotion } from "@/lib/useReducedMotion";
import type { Notice } from "@/lib/translationNotice";
import { TRANSLATION_MODEL, TRANSLATION_STEPS } from "@/lib/translationProgress";

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;

// A language switch keeps this control in place (scripts/patch-next.mjs). If that
// patch ever stops applying, the switch rebuilds the nav and a keyboard reader would
// lose their place, so a control mounted just after a selection takes focus back.
const REFOCUS_MS = 3000;
let refocusUntil = 0;

/**
 * Language control in the top bar's right corner, beside ThemeToggle and built the
 * same way: the current language's code at rest, all of them on hover, focus, or
 * tap. The codes keep the row narrow enough for a phone; each button's accessible
 * name is the language's own name.
 *
 * On a page that is not fully translated, the island can instead grow left and down
 * to carry a message and its button (`notice`), beside the current language alone.
 * Picking the current language switches between that and the list of languages.
 */
export function LanguageToggle({
  open,
  onOpenChange,
  language,
  notice,
  noticeOpen,
  onNoticeOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  language: LanguageSwitch;
  notice: Notice | null;
  noticeOpen: boolean;
  /** Closing it here opens the list of languages. */
  onNoticeOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("Language");
  const { groupProps, press } = useNavDisclosure(open, onOpenChange);
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (Date.now() > refocusUntil) return;
    activeRef.current?.focus({ preventScroll: true });
    // Focus opens the control; a selection has just closed it.
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <div
      {...groupProps}
      role="group"
      aria-label={t("label")}
      className="flex items-start"
    >
      <div className="flex items-center">
      {routing.locales.map((l) => {
        const isActive = l === language.locale;
        const shown = open || isActive;
        return (
          <motion.span
            key={l}
            className="flex items-center overflow-hidden"
            // Beside the message the other languages cannot open on focus.
            inert={noticeOpen && !isActive}
            initial={false}
            animate={{ width: shown ? "auto" : 0, opacity: shown ? 1 : 0 }}
            transition={spring}
          >
            <button
              ref={isActive ? activeRef : undefined}
              type="button"
              lang={l}
              title={localeNames[l]}
              aria-label={localeNames[l]}
              aria-current={isActive ? "true" : undefined}
              aria-expanded={isActive && notice ? noticeOpen : undefined}
              onClick={(e) => {
                if (noticeOpen) {
                  // Safari does not focus a clicked button, and focus is what keeps
                  // the list open once the island has shrunk away from the pointer.
                  onNoticeOpenChange(false);
                  e.currentTarget.focus();
                  return;
                }
                const byKeyboard = e.currentTarget.matches(":focus-visible");
                press(() => {
                  if (isActive && notice) return onNoticeOpenChange(true);
                  if (byKeyboard) refocusUntil = Date.now() + REFOCUS_MS;
                  language.switchTo(l);
                });
              }}
              className={`text-nav flex items-center rounded-full px-2 py-1.5 uppercase transition-colors ${
                isActive ? "text-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              {l}
            </button>
          </motion.span>
        );
      })}
      </div>
      <AnimatePresence initial={false}>
        {noticeOpen && notice ? <NoticePanel key="notice" notice={notice} /> : null}
      </AnimatePresence>
    </div>
  );
}

/** The least time a step stays on the button, so quick ones are still seen. */
const STEP_MS = 400;

/**
 * The step to show, moving one at a time toward the real one. A step back, when
 * some texts are translated again, shows at once.
 */
function useSteppedIndex(target: number) {
  const [shown, setShown] = useState(target);
  if (shown > target) setShown(target);
  else if (shown < 0 && target >= 0) setShown(0); // the click itself
  useEffect(() => {
    if (shown >= target) return;
    const id = setTimeout(() => setShown(shown + 1), STEP_MS);
    return () => clearTimeout(id);
  }, [shown, target]);
  return shown;
}

/**
 * The message and its button. While a translation runs, the button's label rolls
 * from step to step like a slot machine, a check lands at its right end for each
 * step that finishes, and its hairline fills as texts come back.
 */
function NoticePanel({ notice }: { notice: Notice }) {
  const t = useTranslations("Translation");
  const reduce = useReducedMotion();
  const { status, progress, onTranslate } = notice;
  const running = status === "busy" || status === "done";
  const steps = TRANSLATION_STEPS.length;
  // -1 before it starts, then the running step; `steps` once all are done.
  const current = useSteppedIndex(
    status === "done"
      ? steps
      : status === "busy"
        ? TRANSLATION_STEPS.indexOf(progress?.step ?? "read")
        : -1,
  );
  const { done, total } = progress ?? { done: 0, total: 0 };

  const step = current < 0 ? "action" : (TRANSLATION_STEPS[current] ?? "done");
  // Both of the model's steps go through every text, so each is half the work. The
  // label's percentage and the line under it show the same number.
  // When the label is still catching up, the step it shows is already finished.
  const behind = progress != null && progress.step !== step;
  const share = behind ? 0.5 : total > 0 ? done / total / 2 : 0;
  const filled =
    step === "translate" ? share : step === "style" ? 0.5 + share : current > 0 ? 1 : 0;
  const label =
    step === "action"
      ? t("action")
      : t(`steps.${step}`, { percent: Math.round(filled * 100) });
  const roll = reduce ? { duration: 0 } : spring;

  return (
    <motion.div
      className="overflow-hidden"
      initial={{ width: 0, height: 0, opacity: 0 }}
      animate={{ width: "auto", height: "auto", opacity: 1 }}
      exit={{ width: 0, height: 0, opacity: 0 }}
      transition={reduce ? { duration: 0 } : spring}
    >
      {/* A fixed width, so the text does not rewrap while the island grows. On a
          phone it fills the row up to the page edge, covering the logo whole. */}
      <div className="w-[calc(100vw-132px)] py-2 pr-3 pl-2 break-keep min-[500px]:w-60 lg:w-66">
        <p role="status" className="text-note text-fg-muted">
          {/* The button tells how it is going. Only a failure needs other words. */}
          {status === "error" || status === "limited"
            ? t(status)
            : t("message", { model: TRANSLATION_MODEL.name })}
        </p>
        {onTranslate && status !== "limited" ? (
          <button
            type="button"
            aria-label={label}
            // Not `disabled`, which would drop keyboard focus.
            aria-disabled={running}
            onClick={running ? undefined : onTranslate}
            className={`link-button hairline-b text-nav mt-2 w-full justify-between ${
              running ? "pointer-events-none" : ""
            }`}
          >
            {/* Old and new label share one cell, a line high. */}
            <span className="grid flex-1 overflow-hidden text-left whitespace-nowrap tabular-nums">
              <AnimatePresence initial={false}>
                <motion.span
                  key={step}
                  className="[grid-area:1/1]"
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "-110%" }}
                  transition={roll}
                >
                  {label}
                </motion.span>
              </AnimatePresence>
            </span>
            {current < 0 ? (
              <ArrowRight aria-hidden />
            ) : (
              // Each check overlaps the one before it, so the stack grows leftward.
              <span aria-hidden className="flex shrink-0">
                {TRANSLATION_STEPS.slice(0, current).map((name) => (
                  <motion.span
                    key={name}
                    className="-ml-2 flex first:ml-0"
                    initial={reduce ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18 }}
                  >
                    <Check />
                  </motion.span>
                ))}
              </span>
            )}
            {running ? (
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 z-1 h-px origin-left bg-fg transition-transform duration-500 ease-out motion-reduce:transition-none"
                style={{ transform: `scaleX(${filled})` }}
              />
            ) : null}
          </button>
        ) : null}
      </div>
    </motion.div>
  );
}
