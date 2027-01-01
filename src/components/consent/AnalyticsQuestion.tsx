"use client";

import "./consent.css";
import { useEffect, useRef, type MouseEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, NavArrowDown, Xmark } from "iconoir-react";
import { useTranslations } from "next-intl";
import { setConsent, type Consent } from "@/lib/consent";
import { changeQuestion, closeQuestion, useQuestion } from "@/lib/consentQuestion";
import { EASE_SOFT } from "@/lib/motion";

const ROW = 36;
// The button closes into a circle and its check is drawn, then the message follows.
const CHECK_MS = 1300;
const SAID_MS = { full: 4200, necessary: 2800 };

const loadConfetti = () => import("./confetti");

/** Iconoir's InfoCircle, whose "i" turns into a minus (consent.css). */
const InfoIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="10" />
    <path className="consent-stem" d="M8 12h8" vectorEffect="non-scaling-stroke" />
    <path className="consent-dot" d="M12 7.51L12.01 7.49889" />
  </svg>
);

/**
 * The analytics question: two more rows of the site menu, which grows taller for them
 * and never wider. At the bottom of the screen they open upward (`up`), so the links
 * stay where they are. When it opens is decided in lib/consentQuestion.ts.
 */
export function AnalyticsQuestion({ up }: { up: boolean }) {
  const t = useTranslations("Consent");
  const { open, rows, details, answer, said, opener } = useQuestion();
  const box = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const info = useRef<HTMLButtonElement>(null);
  const chevron = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!open) return;
    void loadConfetti();
    // Opened from the footer with the keyboard: go on here.
    if (opener) yes.current?.focus({ preventScroll: true });
  }, [open, opener]);

  const close = () => {
    if (box.current?.contains(document.activeElement)) opener?.focus({ preventScroll: true });
    closeQuestion();
  };
  const closeDetails = () => {
    changeQuestion({ details: false });
    (rows ? chevron : info).current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open || !answer) return;
    const next = () => {
      if (said) return close();
      // The pressed button goes away, so a keyboard reader moves to the message.
      const held = box.current?.contains(document.activeElement);
      changeQuestion({ said: true });
      if (held) requestAnimationFrame(() => message.current?.focus({ preventScroll: true }));
    };
    const timer = setTimeout(next, said ? SAID_MS[answer] : CHECK_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close only reads refs and opener
  }, [open, answer, said]);

  useEffect(() => {
    if (!open || answer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (details) closeDetails();
      else close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const give = (e: MouseEvent<HTMLButtonElement>, next: Consent) => {
    if (answer) return;
    const button = e.currentTarget.closest<HTMLElement>(".consent-button")!;
    // A width to close from, since the grid sets it until now.
    button.style.width = `${button.offsetWidth}px`;
    const copy = next === "full" ? (button.cloneNode(true) as HTMLElement) : null;
    const at = button.getBoundingClientRect();
    setConsent(next);
    changeQuestion({ answer: next, details: false });
    if (copy) void loadConfetti().then(({ burst }) => burst(at, copy));
  };

  return (
    <div ref={box} role="group" aria-label={t("question")} data-up={up || undefined} className="pp-party consent text-note">
      <AnimatePresence>
        {open ? (
          <motion.div
            key="rows"
            className="consent-grow"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: rows && !said ? ROW * 2 : ROW, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.42, ease: EASE_SOFT }}
          >
            {said && answer ? (
              <p ref={message} tabIndex={-1} role="status" className="consent-said">
                {t(`${answer}Done`)}
              </p>
            ) : (
              <div className="consent-rows" data-rows={rows || undefined} data-answer={answer ?? undefined}>
                <div className="consent-label">
                  <span className="consent-ask">
                    {t("question")}
                    <button
                      ref={info}
                      type="button"
                      className="consent-info"
                      aria-label={t(details ? "less" : "more")}
                      aria-expanded={details}
                      onClick={() => changeQuestion({ details: !details })}
                    >
                      <InfoIcon />
                    </button>
                  </span>
                  <span className="consent-hint" id="consent-full">{t("fullHint")}</span>
                </div>
                <div className="consent-button consent-full">
                  <button ref={yes} type="button" className="consent-yes" aria-describedby="consent-full" onClick={(e) => give(e, "full")}>
                    {t("full")}
                  </button>
                  <button
                    ref={chevron}
                    type="button"
                    className="consent-chevron"
                    aria-label={t("options")}
                    aria-expanded={rows}
                    onClick={() => changeQuestion({ rows: !rows })}
                  >
                    <NavArrowDown aria-hidden />
                  </button>
                  <Check className="consent-check" aria-hidden />
                </div>
                <span className="consent-hint consent-second" id="consent-necessary">{t("necessaryHint")}</span>
                <button
                  type="button"
                  className="consent-button consent-limited consent-second"
                  aria-describedby="consent-necessary"
                  onClick={(e) => give(e, "necessary")}
                >
                  <span>{t("necessary")}</span>
                  <Check className="consent-check" aria-hidden />
                </button>
              </div>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
      {/* Not held to the menu's width. */}
      {open && details ? (
        <div className="consent-details" role="note">
          <p><b>{t("full")}</b>{t("fullInfo")}</p>
          <p><b>{t("necessary")}</b>{t("necessaryInfo")}</p>
          <button type="button" aria-label={t("close")} onClick={closeDetails}>
            <Xmark aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}
