"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useModalFocus } from "@/lib/useModalFocus";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { Xmark, ArrowUpRight, Download } from "iconoir-react";
import posthog from "@/lib/analytics";
import { RESUME_URLS, resumeLangFor, type ResumeLang } from "@/lib/links";
import "./resume-sheet.css";

// pdf.js is the bulk of this feature's weight, so the renderer is a separate
// chunk fetched on FIRST OPEN, never on first paint. ssr:false because pdf.js
// needs a DOM (and a worker) — there is nothing to render on the server.
const ResumeDocument = dynamic(() => import("./ResumeDocument"), {
  ssr: false,
});

/* ============================================================================
   Resume viewer: the English and Korean PDFs as two sheets of paper that slide
   up from the bottom together. The one in the site's language is in front; the
   other is a hint behind it, named by its index sticker.

   Peek → full on a click (either paper) or a downward scroll (the front one).
   In full view the other paper's sticker switches to it. Scrolling back to the
   top returns to the peek; Escape, a click outside, the X, or a long pull down
   close it. The page behind is locked and there is no dim overlay.

   This component decides WHICH state each paper is in; resume-sheet.css holds
   every position, timing and color. The scroll thresholds match the love letter
   (LoveLetter.tsx), whose sheet this grew out of.
   ============================================================================ */

type ResumeAPI = { open: (source: string) => void; close: () => void };
const ResumeContext = createContext<ResumeAPI | null>(null);
export const useResume = () => useContext(ResumeContext);

const LANGS: ResumeLang[] = ["en", "ko"];
const NAME = { en: "english", ko: "korean" } as const;
const other = (l: ResumeLang): ResumeLang => (l === "en" ? "ko" : "en");

const GROW_AT_PX = 40; // scroll accumulated in the peek before it opens full
const CLOSE_AT_PX = 320; // over-scroll "pull down" past the top to close
const PEEK_SWIPE_CLOSE_PX = 90; // a downward swipe that puts the peek away
const DUCK_MS = 140; // matches .rs-duck
const EXIT_MS = 420; // matches --rs-move, plus a frame
const OPEN_GUARD_MS = 500; // clicks beside the papers do nothing this soon after opening

// enter: below the screen, before the first slide up.
type Phase = "enter" | "peek" | "full";
// duck: the other tab slips behind the edge. place: that paper is moved below the
// screen, unanimated. rise: it slides up over the open one.
type Switch = "duck" | "place" | "rise" | null;

function ResumeModal({ closing, onClose }: { closing: boolean; onClose: () => void }) {
  const t = useTranslations("Resume");
  const first = resumeLangFor(useLocale());
  const reduce = useReducedMotion();

  const [phase, setPhase] = useState<Phase>("enter");
  const [current, setCurrent] = useState<ResumeLang>(first);
  const [step, setStep] = useState<Switch>(null);
  // Later pages render from the first full view on; the peek only shows page 1.
  const [allPages, setAllPages] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  // Before the effects that move focus into the papers.
  useModalFocus(stageRef, !closing);
  const sheets = useRef<Partial<Record<ResumeLang, HTMLElement | null>>>({});
  const scrollers = useRef<Partial<Record<ResumeLang, HTMLDivElement | null>>>({});
  const lastTop = useRef<Record<ResumeLang, number>>({ en: 0, ko: 0 });
  // Until this time the gesture that opened the paper is absorbed, so a flick
  // never also scrolls the document.
  const pinnedUntil = useRef(0);
  const openedAt = useRef(0);

  const grow = useCallback((lang: ResumeLang) => {
    setCurrent(lang);
    setPhase("full");
    setAllPages(true);
    pinnedUntil.current = performance.now() + 250;
  }, []);

  const pick = (lang: ResumeLang) => {
    if (phase === "peek") {
      grow(lang);
    } else if (phase === "full" && !step && lang !== current) {
      setCurrent(lang);
      setStep("duck");
    }
  };

  const settle = useCallback(() => {
    // The covered paper goes back to its top, ready to be shown again.
    scrollers.current[other(current)]?.scrollTo({ top: 0 });
    setStep(null);
  }, [current]);

  // First slide up: commit the starting position, then animate from it.
  useEffect(() => {
    openedAt.current = performance.now();
    const stage = stageRef.current;
    stage?.focus({ preventScroll: true });
    void stage?.offsetHeight;
    const raf = requestAnimationFrame(() => setPhase("peek"));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Walk a switch through its steps.
  useEffect(() => {
    if (!step) return;
    if (step === "duck") {
      const id = setTimeout(() => setStep("place"), reduce ? 0 : DUCK_MS);
      return () => clearTimeout(id);
    }
    if (step === "place") {
      scrollers.current[current]?.scrollTo({ top: 0 });
      void sheets.current[current]?.offsetHeight;
      const raf = requestAnimationFrame(() => setStep("rise"));
      return () => cancelAnimationFrame(raf);
    }
    // transitionend settles it; the timer covers reduced motion (no transition).
    const id = setTimeout(settle, reduce ? 0 : 1500);
    return () => clearTimeout(id);
  }, [step, current, reduce, settle]);

  // The open paper takes focus, so arrow keys and Page Down scroll it.
  const reading = phase === "full" && !step && !closing;
  useEffect(() => {
    if (reading) scrollers.current[current]?.focus({ preventScroll: true });
  }, [reading, current]);

  // Back to the peek when scrolled all the way up. lastTop means it only fires
  // after actually scrolling down, so a paper that opens at 0 stays open.
  const onScroll = (lang: ResumeLang) => {
    const top = scrollers.current[lang]?.scrollTop ?? 0;
    if (reading && lang === current && top <= 0 && lastTop.current[lang] > 0) setPhase("peek");
    lastTop.current[lang] = top;
  };

  // Wheel and touch. Wheel is non-passive so the peek's scroll can be prevented.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || closing || phase === "enter") return;
    const full = phase === "full";
    const atTop = () => (scrollers.current[current]?.scrollTop ?? 0) <= 0;
    let grown = 0;
    let pull = 0;
    let startY = 0;

    const onWheel = (e: WheelEvent) => {
      if (!full) {
        e.preventDefault();
        if (e.deltaY > 0) {
          pull = 0;
          grown += e.deltaY;
          if (grown > GROW_AT_PX) grow(current);
        } else {
          grown = 0;
          pull -= e.deltaY;
          if (pull > CLOSE_AT_PX) onClose();
        }
      } else if (performance.now() < pinnedUntil.current) {
        e.preventDefault();
        pinnedUntil.current = performance.now() + 200;
      } else if (atTop() && e.deltaY < 0) {
        pull -= e.deltaY;
        if (pull > CLOSE_AT_PX) onClose();
      } else {
        pull = 0;
      }
    };
    const onTouchStart = (e: TouchEvent) => {
      startY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? 0;
      if (!full) {
        if (startY - y > GROW_AT_PX) grow(current);
        else if (y - startY > PEEK_SWIPE_CLOSE_PX) onClose();
      } else if (!atTop() || startY === 0) {
        // Scrolling, or still the swipe that opened the paper.
        startY = y;
      } else if (y - startY > CLOSE_AT_PX) {
        onClose();
      }
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("touchstart", onTouchStart, { passive: true });
    stage.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("touchstart", onTouchStart);
      stage.removeEventListener("touchmove", onTouchMove);
    };
  }, [phase, current, closing, grow, onClose]);

  // Escape closes. So does Back or Forward: the layout that holds the papers stays
  // when the page changes, so they would be left lying over the next page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onClose);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onClose);
    };
  }, [onClose]);

  const classFor = (lang: ResumeLang) => {
    const mine = lang === current;
    // While ducking, the open paper still looks open; the change shows with the rise.
    const front = step === "duck" ? !mine : mine;
    const role = front ? "rs-front" : "rs-back";
    if (closing || phase === "enter") return role;
    if (phase === "peek") return `${role} rs-peek`;
    if (step === "duck") return mine ? `${role} rs-under rs-duck` : `${role} rs-full`;
    if (step) return mine ? `${role} rs-rise ${step === "place" ? "rs-place" : ""}` : `${role} rs-full`;
    return mine ? `${role} rs-full` : `${role} rs-under`;
  };

  return (
    <div
      ref={stageRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={t("label")}
      data-phase={closing ? "closing" : phase}
      className="rs-stage"
    >
      {/* Transparent click-to-close area — no dim overlay, same as the letter. It
          covers the button that opened the papers, so the second half of a double
          click lands here. timeStamp is when the click happened, even if the page
          was too busy to handle it until later. */}
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("close")}
        className="absolute inset-0 cursor-default bg-transparent"
        onClick={(e) => {
          if (e.timeStamp - openedAt.current > OPEN_GUARD_MS) onClose();
        }}
      />

      {LANGS.map((lang) => (
        <section
          key={lang}
          ref={(el) => {
            sheets.current[lang] = el;
          }}
          aria-label={t(NAME[lang])}
          data-lang={lang}
          data-second={lang !== first || undefined}
          className={`rs-sheet ${classFor(lang)}`}
          onTransitionEnd={(e) => {
            if (step === "rise" && lang === current && e.target === e.currentTarget && e.propertyName === "transform")
              settle();
          }}
        >
          <div
            ref={(el) => {
              scrollers.current[lang] = el;
            }}
            tabIndex={-1}
            inert={!(reading && lang === current)}
            onScroll={() => onScroll(lang)}
            className="rs-scroll"
          >
            <div className="rs-col">
              <ResumeDocument lang={lang} allPages={allPages} />

              {/* Download hits the proxy with download=1, which sets
                  Content-Disposition: attachment — a `download` attribute alone is
                  ignored cross-origin, so the Storage URL could never force a save. */}
              <div className="mt-14 flex flex-wrap items-center gap-8 px-8 pb-24 sm:px-16">
                <a
                  href={`/api/resume?lang=${lang}&download=1`}
                  className="link-button hairline-b"
                  onClick={() => posthog.capture("resume_downloaded", { from: "modal", lang })}
                >
                  <span>{t("download")}</span>
                  <Download aria-hidden />
                </a>
                <a
                  href={RESUME_URLS[lang]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-button hairline-b"
                  onClick={() => posthog.capture("resume_opened_new_tab", { lang })}
                >
                  <span>{t("newTab")}</span>
                  <ArrowUpRight aria-hidden />
                </a>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="rs-hit"
            aria-label={t("openVersion", { version: t(NAME[lang]) })}
            onClick={() => pick(lang)}
          >
            <span className="rs-sticker">{t(NAME[lang])}</span>
          </button>
        </section>
      ))}

      <button type="button" onClick={onClose} aria-label={t("close")} className="rs-close">
        <Xmark width={26} height={26} />
      </button>
    </div>
  );
}

/**
 * Hosts the resume sheet + the open/close bridge. Mount once, high in the tree
 * (the locale layout), so any trigger can call `useResume()?.open(source)`.
 */
export function ResumeProvider({ children }: { children: ReactNode }) {
  // The id changes on every open, so a fast close-then-reopen (during the slide
  // out) gets a fresh instance rather than reusing the old one.
  const [sheet, setSheet] = useState<{ id: number; closing: boolean } | null>(null);
  const isOpen = sheet !== null && !sheet.closing;
  const isClosing = sheet?.closing ?? false;

  // Lock the PAGE while the sheet is up. This site scrolls on <html> (see
  // globals.css), so locking body overflow alone does not hold — lock
  // documentElement and pad the scrollbar gutter to avoid a layout shift.
  useEffect(() => {
    if (!isOpen) return;
    const doc = document.documentElement;
    const gutter = window.innerWidth - doc.clientWidth;
    const prevOverflow = doc.style.overflow;
    const prevPad = doc.style.paddingRight;
    doc.style.overflow = "hidden";
    if (gutter > 0) doc.style.paddingRight = `${gutter}px`;
    return () => {
      doc.style.overflow = prevOverflow;
      doc.style.paddingRight = prevPad;
    };
  }, [isOpen]);

  // Keep the papers mounted while they slide out.
  useEffect(() => {
    if (!isClosing) return;
    const id = setTimeout(() => setSheet(null), EXIT_MS);
    return () => clearTimeout(id);
  }, [isClosing]);

  const close = useCallback(() => setSheet((s) => (s ? { ...s, closing: true } : s)), []);
  const open = useCallback((source: string) => {
    posthog.capture("resume_opened", { source });
    setSheet((s) => ({ id: (s?.id ?? 0) + 1, closing: false }));
  }, []);
  const value = useMemo<ResumeAPI>(() => ({ open, close }), [open, close]);

  return (
    <ResumeContext.Provider value={value}>
      {children}
      {/* Only ever set by a click, so document exists here. */}
      {sheet
        ? createPortal(<ResumeModal key={sheet.id} closing={sheet.closing} onClose={close} />, document.body)
        : null}
    </ResumeContext.Provider>
  );
}
