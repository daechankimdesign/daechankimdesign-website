"use client";

import { useEffect } from "react";

// The strips of the window the fixed navs take: the top bar, and the docked pill,
// which is centered and narrow, so only controls that reach the middle are under it.
const TOP_BAR = 80;
const PILL_TOP = 112;
const PILL_HALF_WIDTH = 140;

/** Slides the page off a covered footer control. */
function uncover(el: HTMLElement, footer: HTMLElement) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior = reduce ? "instant" : "smooth";
  // A mat taller than the window follows the page, so its controls scroll by.
  if (getComputedStyle(footer).position !== "fixed") {
    el.scrollIntoView({ block: "center", behavior });
    return;
  }
  const end = document.documentElement.scrollHeight - window.innerHeight;
  // Only the reveal is animated, not the whole length of a long page.
  const start = end - footer.offsetHeight;
  if (!reduce && window.scrollY < start) window.scrollTo({ top: start, behavior: "instant" });
  window.scrollTo({ top: end, behavior });
}

/** Moves a page control out from under the navs. */
function clearNavs(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const low = window.innerHeight - PILL_TOP;
  if (r.height > low - TOP_BAR) return; // it cannot fit between them
  const middle = window.innerWidth / 2;
  const reachesPill = r.left < middle + PILL_HALF_WIDTH && r.right > middle - PILL_HALF_WIDTH;
  const by = r.top < TOP_BAR ? r.top - TOP_BAR : reachesPill && r.bottom > low ? r.bottom - low : 0;
  if (by) window.scrollBy({ top: by, behavior: "instant" });
}

/**
 * Keeps the keyboard's place visible. The browser scrolls to a focused control only
 * when it is outside the window, and does not know what lies over it: the page over
 * the fixed footer (both footers use this), or the navs over the page. Only focus
 * from the keyboard counts, so a click never scrolls. Renders nothing.
 */
export function FocusInView() {
  useEffect(() => {
    let pointer = false; // a clicked text field matches :focus-visible too
    let frame = 0;
    const onPointer = () => {
      pointer = true;
    };
    const onKey = () => {
      pointer = false;
    };
    const onFocus = (e: FocusEvent) => {
      cancelAnimationFrame(frame);
      const el = e.target;
      if (pointer || !(el instanceof HTMLElement) || !el.matches(":focus-visible")) return;
      const footer = el.closest<HTMLElement>("footer.pp-mat, footer.reveal-footer");
      if (footer) uncover(el, footer);
      // A frame later, once the browser has done its own scrolling.
      else if (el.closest(".reveal-content") && el.id !== "content")
        frame = requestAnimationFrame(() => clearNavs(el));
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus);
    };
  }, []);

  return null;
}
