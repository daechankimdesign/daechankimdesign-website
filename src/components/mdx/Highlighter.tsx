"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useInView } from "framer-motion";
import { useLocale } from "next-intl";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { drawHighlight } from "@/lib/highlight";
import { TRANSLATION_REVEAL_EVENT } from "@/lib/translationReveal";

/**
 * Bold text with the site's hand-drawn highlighter behind it — the SAME mark as
 * the work-tile hover and the hero. Instead of hover, the mark SKETCHES IN once,
 * the moment the phrase scrolls into view, and then stays.
 *
 * Structure mirrors WorkTile: `.hl-host` (position:relative) anchors
 * rough-notation's absolutely-positioned SVG to THIS phrase — not a transformed
 * ancestor like a RevealBlock, whose transform would otherwise become the SVG's
 * containing block and shift the mark. `.hl-mark` carries `z-index:1` (globals)
 * so the text always sits ABOVE the translucent marker and stays crisp.
 *
 * Reduced motion draws the mark instantly (no sketch). The annotation is removed
 * on unmount so nothing leaks across client navigations.
 */
export function Highlighter({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const locale = useLocale(); // other words, another mark
  // Fire once, when the phrase is comfortably into view (its top past ~25% up
  // from the viewport bottom), so the mark draws as the text settles in.
  const inView = useInView(hostRef, {
    once: true,
    margin: "0px 0px -25% 0px",
  });

  useEffect(() => {
    const mark = markRef.current;
    if (!inView || !mark) return;
    const draw = () => drawHighlight(mark, { instant: !!reduce }).remove;
    let remove = draw();
    // The mark is measured once, so a translated phrase needs a new one.
    const redraw = () => {
      remove();
      remove = draw();
    };
    mark.addEventListener(TRANSLATION_REVEAL_EVENT, redraw);
    return () => {
      mark.removeEventListener(TRANSLATION_REVEAL_EVENT, redraw);
      remove();
    };
  }, [inView, reduce, locale]);

  return (
    <strong ref={hostRef} className="hl-host">
      <span ref={markRef} className="hl-mark">
        {children}
      </span>
    </strong>
  );
}
