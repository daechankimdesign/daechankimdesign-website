"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useInView } from "framer-motion";
import { annotate } from "rough-notation";
import { useSkipEntrance } from "@/lib/languageSwitch";
import { drawHighlight, HL_MARK } from "@/lib/highlight";
import { TRANSLATION_REVEAL_EVENT } from "@/lib/translationReveal";

/**
 * The site's hand-drawn marker behind a phrase, drawn when the caller says so, and
 * redrawn when the text or the page changes size. After Magic UI's Highlighter.
 *
 * rough-notation measures the phrase when it draws, so turn `active` on only once
 * the phrase has settled, with no transform or fade still running.
 */
export function Highlighter({
  children,
  active,
  animationDuration,
  padding = HL_MARK.padding,
}: {
  children: ReactNode;
  active: boolean;
  /** In ms. 0 shows it drawn, as under reduced motion. */
  animationDuration: number;
  /** One number, or [vertical, horizontal]. A negative vertical value thins the band. */
  padding?: number | [number, number];
}) {
  const elementRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!active || !element) return;

    const annotation = annotate(element, {
      type: "highlight",
      multiline: true,
      animate: animationDuration > 0, // it reads a duration of 0 as "not set"
      animationDuration,
      ...HL_MARK,
      padding,
    });
    annotation.show();

    // rough-notation positions its SVG from a one-time measurement; re-measure
    // when the element or the page reflows so the mark stays aligned.
    const redraw = () => {
      annotation.hide();
      annotation.show();
    };
    const resizeObserver = new ResizeObserver(redraw);
    resizeObserver.observe(element);
    resizeObserver.observe(document.body);

    return () => {
      resizeObserver.disconnect();
      annotation.remove();
    };
  }, [active, animationDuration, padding]);

  return (
    <span ref={elementRef} className="relative inline-block bg-transparent">
      {children}
    </span>
  );
}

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
export function HighlightOnView({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);
  const skip = useSkipEntrance();
  // Fire once, when the phrase is comfortably into view (its top past ~25% up
  // from the viewport bottom), so the mark draws as the text settles in.
  const inView = useInView(hostRef, {
    once: true,
    margin: "0px 0px -25% 0px",
  });

  useEffect(() => {
    const mark = markRef.current;
    if (!inView || !mark) return;
    const draw = () => drawHighlight(mark, { instant: skip }).remove;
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
  }, [inView, skip]);

  return (
    <strong ref={hostRef} className="hl-host">
      <span ref={markRef} className="hl-mark">
        {children}
      </span>
    </strong>
  );
}
