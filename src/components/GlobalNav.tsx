"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { motionKey, useReducedMotion } from "@/lib/useReducedMotion";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { AnalyticsToggle } from "./consent/AnalyticsToggle";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";
import { useLanguageSwitch } from "@/lib/useLanguageSwitch";
import { navHoverEnter, navHoverLeave } from "@/lib/navHover";
import { useTranslationNotice } from "@/lib/translationNotice";

// Apply the corrected visibility BEFORE the browser paints on the client (so a
// reload while scrolled past the hero doesn't flash the bar in), falling back to
// a plain effect on the server to avoid the SSR useLayoutEffect warning.
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// A beat after the page arrives, so the island is seen growing.
const NOTICE_DELAY = 900;
// Reading on this far puts the message away.
const NOTICE_SCROLL = 80;

// The surface of the UniversalNav pill. The radius is half its resting height, so
// it is a pill at rest and keeps its corners when the language island grows.
const ISLAND = "flex items-center rounded-[20px] border border-hairline-faint bg-canvas p-1 drop-shadow-xl";

/**
 * Top bar: the logo on the left, the analytics, language and theme controls on the
 * right, each in its own island.
 * On the Home page the LOGO stays hidden over the hero, which already carries the
 * name, and slides down once the hero's bottom edge (`#hero-sentinel`) scrolls
 * above the viewport top. The controls are always there, so the language can be
 * changed on the first screen. On every other page both show from the start.
 * `fixed` (out of flow), at z-30 below the UniversalNav pill (z-40).
 *
 * Visibility is driven by reading the sentinel's live position every scroll
 * frame (rAF-throttled), NOT an IntersectionObserver: a zero-height sentinel
 * only fires an IO callback at the instant it crosses the viewport edge and goes
 * silent while it sits inside the viewport, so scrolling back up into the hero
 * would never re-hide the logo. A per-frame read updates reliably in BOTH
 * directions.
 */
export function GlobalNav() {
  const t = useTranslations("Nav");
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [shown, setShown] = useState(!isHome);
  // When true, the next visibility change snaps (no slide). Used for the initial
  // measure and route changes, so ONLY genuine scroll-driven reveals/hides animate.
  const [instant, setInstant] = useState(true);
  // Plays the slide-down entrance ONCE on mount (from above the viewport into
  // place), then hands visibility control to the scroll/route logic below. Takes
  // precedence over `instant` so the bar always eases in on first paint.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // <GlobalNav /> lives in the layout OUTSIDE the keyed PageTransition, so it
  // never unmounts on client-side navigation and `shown` persists across routes.
  // Reset it synchronously during render when the route type flips, so the first
  // committed frame on the new route is already correct: arriving on Home starts
  // hidden over the hero (no reveal-then-hide flicker), leaving Home starts shown.
  const [prevIsHome, setPrevIsHome] = useState(isHome);
  if (prevIsHome !== isHome) {
    setPrevIsHome(isHome);
    setInstant(true);
    setShown(!isHome);
  }

  useIsoLayoutEffect(() => {
    // Off the home page there's no hero to hide behind — always show the bar.
    if (!isHome) {
      setInstant(true);
      setShown(true);
      return;
    }

    let raf = 0;
    let first = true;
    const measure = () => {
      raf = 0;
      const sentinel = document.getElementById("hero-sentinel");
      // Shown once the hero's bottom edge has scrolled above the viewport top;
      // hidden whenever any of the hero is still in view. Fallback (no sentinel):
      // roughly a hero's worth of scroll.
      const past = sentinel
        ? sentinel.getBoundingClientRect().top <= 0
        : window.scrollY > window.innerHeight * 0.7;
      setInstant(first); // the initial correction snaps; later scroll updates slide
      first = false;
      setShown(past);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };

    measure(); // correct initial state before paint (e.g. a reload partway down)
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isHome]);

  // The one open control, so opening one closes the others.
  const language = useLanguageSwitch();
  const [openControl, setOpenControl] = useState<"analytics" | "language" | "theme" | null>(null);
  const setLanguageOpen = useCallback(
    (open: boolean) => setOpenControl((cur) => (open ? "language" : cur === "language" ? null : cur)),
    [],
  );
  const setAnalyticsOpen = useCallback(
    (open: boolean) => setOpenControl((cur) => (open ? "analytics" : cur === "analytics" ? null : cur)),
    [],
  );
  const setThemeOpen = useCallback(
    (open: boolean) => setOpenControl((cur) => (open ? "theme" : cur === "theme" ? null : cur)),
    [],
  );

  // On a page that is not fully translated the language island grows by itself to
  // show a message, and keeps it until the reader scrolls on, clicks elsewhere, or
  // presses Escape. After that, picking the current language brings it back.
  const notice = useTranslationNotice();
  const [noticePinned, setNoticePinned] = useState(false);
  const languageIsland = useRef<HTMLDivElement>(null);
  const noticeKey = notice && `${notice.id}:${notice.state}:${notice.status}`;
  const noticeIdle = notice?.status === "idle";
  // Success is shown where the reader is already looking, never opened for it.
  const noticeDone = notice?.status === "done";
  useEffect(() => {
    if (!noticeKey || noticeDone) return;
    const id = setTimeout(() => setNoticePinned(true), noticeIdle ? NOTICE_DELAY : 0);
    return () => clearTimeout(id);
  }, [noticeKey, noticeIdle, noticeDone]);
  // An open control goes first, so the message never lands under a choice.
  const noticeOpen = noticePinned && notice !== null && openControl === null;
  // Hover and focus do not swap the message for the languages; a click does.
  const openLanguages = useCallback(
    (open: boolean) => {
      if (!(open && noticeOpen)) setLanguageOpen(open);
    },
    [noticeOpen, setLanguageOpen],
  );
  const changeNotice = (open: boolean) => {
    setNoticePinned(open);
    setOpenControl(open ? null : "language");
  };
  useEffect(() => {
    if (!noticeOpen) return;
    const from = window.scrollY;
    const unpin = () => setNoticePinned(false);
    const onScroll = () => {
      if (window.scrollY - from > NOTICE_SCROLL) unpin();
    };
    const onClick = (e: MouseEvent) => {
      if (!languageIsland.current?.contains(e.target as Node)) unpin();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") unpin();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [noticeOpen, noticeKey]);

  // Entrance: ease down from the top on first paint.
  const entrance = reduce ? { duration: 0 } : ({ type: "spring", stiffness: 320, damping: 34, delay: 0.2 } as const);

  return (
    <>
      <header
        data-top-bar
        // Over the hero the bar's empty middle lets the pointer through to it.
        className={`fixed inset-x-0 top-0 z-30 text-[#e1e1e1] mix-blend-difference ${shown ? "" : "pointer-events-none"}`}
        // Hovering the top bar lifts the UniversalNav pill to its top position
        // (see @/lib/navHover) — reuses the pill's existing top/bottom swap.
        onMouseEnter={navHoverEnter}
        onMouseLeave={() => navHoverLeave()}
      >
        <nav aria-label={t("site")} className="container-page flex h-16 items-center">
          <motion.div
            key={motionKey(reduce)}
            className="shrink-0"
            // Off screen it must not take keyboard focus. Only once scripts run:
            // without them it stays on screen, and has to work.
            inert={mounted && !shown}
            initial={{ y: -64 }}
            animate={{ y: shown ? 0 : -64 }}
            transition={
              reduce || (mounted && instant)
                ? { duration: 0 }
                : !mounted
                  ? entrance
                  : { type: "spring", stiffness: 380, damping: 40, delay: shown ? 0.15 : 0 }
            }
          >
            <Link href="/" className="text-logo -my-0.5 block py-0.5 no-underline text-[#e1e1e1]">
              Daechan Kim
            </Link>
          </motion.div>
        </nav>
      </header>
      {/* The controls, an island each, in line with the nav island. Outside the bar,
          whose blend would invert them. */}
      <div data-top-bar className={`pointer-events-none fixed inset-x-0 top-3 has-data-grown:z-[41] ${noticeOpen ? "z-[41]" : "z-40"}`}>
        <motion.div
          key={motionKey(reduce)}
          className="container-page flex justify-end"
          initial={{ y: -64 }}
          animate={{ y: 0 }}
          transition={entrance}
        >
          <div className="pointer-events-auto flex items-start gap-2" onMouseEnter={navHoverEnter} onMouseLeave={() => navHoverLeave()}>
            {/* On a phone the translation message needs the whole row. */}
            <div className={`${ISLAND} ${noticeOpen ? "max-[499px]:hidden" : ""}`}>
              <AnalyticsToggle
                open={openControl === "analytics"}
                onOpenChange={setAnalyticsOpen}
                blocked={noticeOpen || (openControl !== null && openControl !== "analytics")}
              />
            </div>
            <div ref={languageIsland} className={ISLAND}>
              <LanguageToggle
                open={openControl === "language"}
                onOpenChange={openLanguages}
                language={language}
                notice={notice}
                noticeOpen={noticeOpen}
                onNoticeOpenChange={changeNotice}
              />
            </div>
            <div className={ISLAND}>
              <ThemeToggle open={openControl === "theme"} onOpenChange={setThemeOpen} />
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
}
