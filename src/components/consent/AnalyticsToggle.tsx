"use client";

import "./consent.css";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { motion } from "framer-motion";
import { GraphUp, NavArrowDown, Xmark } from "iconoir-react";
import { useTranslations } from "next-intl";
import { getConsent, onConsentChange, setConsent } from "@/lib/consent";
import { useNavDisclosure } from "@/lib/useNavDisclosure";
import { useReducedMotion } from "@/lib/useReducedMotion";

// ask:    "Allow analytics?" and the two options
// thanks: after a first "Necessary only", then moves on to the second question
// again:  "Grant full access?"
// done:   the last message, which closes by itself
type Step = "ask" | "thanks" | "again" | "done";
type Said = "necessary" | "yes" | "no";
type Option = "full" | "necessary";

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;
// A beat after the page arrives, so the island is seen growing.
const ASK_DELAY = 900;
// Reading on this far puts the question away.
const ASK_SCROLL = 80;
const THANKS_MS = 3200;
const DONE_MS = 5000;
// A double click on one step must not answer the next.
const GUARD_MS = 500;

const REST = 34; // the icon alone
const OPEN = 220; // clears the site menu from 1024px
// A phone's page edges, the two other islands and this one's own edge. The island
// then fills the row and covers the logo whole, as the language message does.
const PHONE_REST = 150;

const loadConfetti = () => import("./confetti");
const onResize = (f: () => void) => {
  addEventListener("resize", f);
  return () => removeEventListener("resize", f);
};
const noHover = () => matchMedia("(hover: none)").matches;

/** Iconoir's InfoCircle, whose "i" turns into a minus (consent.css). */
const InfoIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="10" />
    <path className="consent-stem" d="M8 12h8" vectorEffect="non-scaling-stroke" />
    <path className="consent-dot" d="M12 7.51L12.01 7.49889" />
  </svg>
);

/**
 * Analytics control in the top bar, beside the language and theme. At rest it is one
 * icon. Until the question is answered it widens by itself to one line, and folds
 * away when the reader scrolls on or clicks elsewhere. Hover, keyboard focus or a tap
 * drops the options open. Nothing is recorded before a yes (lib/analytics.ts).
 */
export function AnalyticsToggle({
  open,
  onOpenChange,
  blocked,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Another control or the translation message is open, so this one waits as an icon. */
  blocked: boolean;
}) {
  const t = useTranslations("Consent");
  const id = useId();
  const reduce = useReducedMotion();
  const answer = useSyncExternalStore(onConsentChange, getConsent, () => null);
  const windowWidth = useSyncExternalStore(onResize, () => innerWidth, () => 1280);
  const { groupProps } = useNavDisclosure(open, onOpenChange);

  const [step, setStep] = useState<Step>("ask");
  const [said, setSaid] = useState<Said>("necessary");
  const [asking, setAsking] = useState(false);
  const [details, setDetails] = useState(false);
  const [lit, setLit] = useState<Option | null>(null);
  const [reply, setReply] = useState<"no" | "yes">("yes");
  const [height, setHeight] = useState(0);

  const island = useRef<HTMLDivElement>(null);
  const lead = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const ready = useRef(0);
  const moved = useRef(false); // the pointer has moved since the last step
  const openAtPress = useRef(false);

  const go = useCallback((next: Step) => {
    moved.current = false;
    ready.current = performance.now() + GUARD_MS;
    setDetails(false);
    setStep(next);
  }, []);
  const finish = useCallback(() => {
    go("ask");
    setAsking(false);
    onOpenChange(false);
  }, [go, onOpenChange]);

  // First visit: the question shows itself once the page has settled.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (getConsent() === null) setAsking(true);
    }, ASK_DELAY);
    return () => clearTimeout(timer);
  }, []);

  // Not while something else is open, or the scroll that puts that away would put away
  // a question nobody has seen.
  const waiting = !blocked && (asking || step === "again");
  useEffect(() => {
    if (!waiting) return;
    const from = scrollY;
    const away = () => {
      setAsking(false);
      setStep((s) => (s === "again" ? "ask" : s));
    };
    const onScroll = () => {
      if (Math.abs(scrollY - from) > ASK_SCROLL) away();
    };
    const onDown = (e: globalThis.PointerEvent) => {
      if (!island.current?.contains(e.target as Node)) away();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") away();
    };
    addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [waiting]);

  // A message moves on by itself, but not under a pointer that moved onto it or a
  // keyboard reader. A pointer still resting where the button was does not count.
  useEffect(() => {
    if (step !== "thanks" && step !== "done") return;
    const timer = setInterval(() => {
      const held = moved.current && island.current?.matches(":hover");
      if (held || island.current?.querySelector(".consent-close:focus-visible")) return;
      if (step === "thanks") go("again");
      else finish();
    }, step === "thanks" ? THANKS_MS : DONE_MS);
    return () => clearInterval(timer);
  }, [step, go, finish]);

  // The island follows the height of what is in it.
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const sizes = new ResizeObserver(() => setHeight(el.offsetHeight));
    sizes.observe(el);
    return () => sizes.disconnect();
  }, []);

  const full = !blocked && (open || step !== "ask");
  // On a tablet the line would lie on the site menu, so it stays an icon there.
  const line = !blocked && asking && (windowWidth < 768 || windowWidth >= 920);
  const question = step === "ask" || step === "again";
  useEffect(() => {
    if (full) void loadConfetti();
  }, [full]);

  const say = (e: MouseEvent<HTMLButtonElement>, next: Said) => {
    if (e.timeStamp < ready.current) return;
    // Asked once. Someone who comes back to turn analytics off is not asked again.
    const change = next === "necessary" && getConsent() !== null;
    const now = change ? "no" : next;
    setSaid(now);
    setConsent(next === "yes" ? "full" : "necessary");
    if (now !== "no") {
      const at = e.currentTarget.getBoundingClientRect();
      void loadConfetti().then(({ burst }) => burst(at, next === "yes"));
    }
    // The pressed button goes away, so a keyboard reader moves to one that stays.
    if (e.detail === 0) lead.current?.focus({ preventScroll: true });
    setLit(null);
    setReply("yes");
    setAsking(false);
    go(next === "necessary" && !change ? "thanks" : "done");
  };

  const phone = windowWidth < 500;
  const openWidth = phone ? Math.max(180, windowWidth - PHONE_REST) : OPEN;
  const move = reduce ? { duration: 0 } : spring;
  // Full access is lit until an answer is pointed at, then the answer given before.
  const pill: Option = lit ?? answer ?? "full";
  const title = step === "ask" ? t("ask") : step === "again" ? t("again") : t(`${said}Title`);

  const option = (which: Option) => (
    <button
      type="button"
      data-lit={pill === which || undefined}
      aria-pressed={answer === which}
      onPointerEnter={(e) => e.pointerType === "mouse" && setLit(which)}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && setLit(which)}
      onClick={(e) => say(e, which === "full" ? "yes" : "necessary")}
    >
      <span className="text-nav">{t(which)}</span>
      <span className="text-note">{t(`${which}Hint`)}</span>
    </button>
  );

  return (
    <div
      {...groupProps}
      role="group"
      aria-label={t("link")}
      data-grown={full || line || undefined}
      onPointerDown={() => {
        openAtPress.current = open;
        groupProps.onPointerDown();
      }}
      onPointerMove={(e) => {
        if (e.movementX || e.movementY) moved.current = true;
      }}
    >
      <motion.div
        ref={island}
        className="consent"
        initial={false}
        animate={{ width: full || (line && phone) ? openWidth : line ? "auto" : REST }}
        transition={move}
      >
        <div className="consent-head">
          <button
            ref={lead}
            type="button"
            className="consent-lead"
            data-info={(full && question) || undefined}
            title={full ? undefined : t("link")}
            aria-label={full && question ? t(details ? "less" : "more") : t("link")}
            aria-expanded={full && question ? details : full}
            onClick={(e) => {
              if (step === "again" || (step === "ask" && (e.detail === 0 ? open : openAtPress.current))) setDetails(!details);
              else onOpenChange(true);
            }}
          >
            <GraphUp aria-hidden />
            <InfoIcon />
          </button>
          <div className="consent-title text-nav" inert={!full && !line}>
            {step === "ask" ? (
              <button
                type="button"
                tabIndex={-1}
                aria-expanded={full}
                onClick={() => onOpenChange(!(noHover() && openAtPress.current))}
              >
                <span key={title}>{title}</span>
                <NavArrowDown aria-hidden />
              </button>
            ) : (
              <p role="status" key={title}>{title}</p>
            )}
            {step === "done" ? (
              <button
                type="button"
                className="consent-close"
                aria-label={t("close")}
                onClick={(e) => {
                  if (e.timeStamp >= ready.current) finish();
                }}
              >
                <Xmark aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        <motion.div
          // Takes no part in the width of the one-line question.
          className="w-0 min-w-full overflow-hidden"
          inert={!full}
          initial={false}
          animate={{ height: full ? height : 0, opacity: full ? 1 : 0 }}
          transition={move}
        >
          <div ref={body} style={{ width: openWidth }}>
            {question ? (
              <div className="consent-fold" id={id} data-open={details || undefined}>
                <div>
                  <p className="text-note">
                    {t.rich(`${step}Info`, { b: (chunks) => <b>{chunks}</b> })}
                  </p>
                </div>
              </div>
            ) : null}
            {step === "ask" ? (
              <div key="ask" className="consent-options" data-pill={pill} onPointerLeave={() => setLit(null)} onBlur={() => setLit(null)}>
                <span className="consent-pill" />
                {option("full")}
                {option("necessary")}
              </div>
            ) : step === "again" ? (
              <div key="again" className="consent-answers text-nav" data-pill={reply} onPointerLeave={() => setReply("yes")} onBlur={() => setReply("yes")}>
                <span className="consent-pill" />
                {(["no", "yes"] as const).map((which) => (
                  <button
                    key={which}
                    type="button"
                    data-lit={reply === which || undefined}
                    // Only a pointer that moves counts, not one resting from the last click.
                    onPointerMove={(e) => e.pointerType === "mouse" && (e.movementX || e.movementY) && setReply(which)}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && setReply(which)}
                    onClick={(e) => say(e, which)}
                  >
                    {t(which)}
                  </button>
                ))}
              </div>
            ) : (
              <p key={step + said} role="status" className="consent-message text-note">
                {t(`${said}Body`)}
              </p>
            )}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
