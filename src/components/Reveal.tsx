"use client";

import { createElement, useCallback, useRef, useState, type ReactNode } from "react";
import { motion, type Variants } from "framer-motion";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { EASE_OUT, DURATION, STAGGER, DELAY, IN_VIEW } from "@/lib/motion";

/**
 * Entrance reveal — the on-load sequence from the reference site: the nav is
 * already present, then the hero content group fades up together, top-to-bottom,
 * with a brief hold and an ease-out settle (fast start, slow finish).
 *
 * `Reveal` is the stagger container; wrap each line/block in a `RevealItem`. The
 * cascade reads as one cohesive entrance rather than N independent animations.
 * The easing and timings are the shared tokens in src/lib/motion.ts.
 *
 * Reduced-motion: the whole thing renders inert (content simply present).
 */

const LOW = { opacity: 0, y: 24 } as const;
const SHOW = { opacity: 1, y: 0 } as const;

const container: Variants = {
  hidden: {},
  show: {
    transition: {
      // Header appears first (shortest delay); a gentle top-to-bottom cascade.
      // Shared tokens — see src/lib/motion.ts.
      delayChildren: DELAY.header,
      staggerChildren: STAGGER,
    },
  },
};

const item: Variants = {
  hidden: LOW,
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION, ease: EASE_OUT },
  },
};

export function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={container}
      initial="hidden"
      animate="show"
    >
      {children}
    </motion.div>
  );
}

/**
 * Section-level reveal triggered when the block scrolls into view (once). Use to
 * bring whole page sections in as the reader reaches them.
 *
 * `rise` defaults to a fade-up (opacity + translateY). Pass `rise={false}` for
 * sections that contain `position: sticky` or scroll-jacked children — a
 * transformed ancestor would break sticky and skew getBoundingClientRect math,
 * so those fade in on opacity alone (no transform ever applied).
 */
export function RevealOnView({
  children,
  className,
  rise = true,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  rise?: boolean;
  // Extra hold before this section reveals. Use to sequence a section behind the
  // hero when it's already in view on load (otherwise whileInView fires at once).
  delay?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={rise ? LOW : { opacity: 0 }}
      whileInView={rise ? SHOW : { opacity: 1 }}
      viewport={IN_VIEW}
      transition={{ duration: DURATION, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

// Element tags a RevealItem can render as (kept small; extend as needed).
const ITEM_TAGS = {
  div: motion.div,
  h1: motion.h1,
  h2: motion.h2,
  p: motion.p,
  span: motion.span,
} as const;

export function RevealItem({
  as = "div",
  children,
  className,
}: {
  as?: keyof typeof ITEM_TAGS;
  children: ReactNode;
  className?: string;
}) {
  const Comp = ITEM_TAGS[as];
  // Entrance (framer opacity/transform) lives on Comp; the edge-fade dim lives
  // on the inner wrapper. Separate elements → the opacities multiply, so a block
  // enters dimmed from the bottom and brightens as it clears the band.
  return (
    <Comp className={className} variants={item}>
      <span className="edge-fade block">{children}</span>
    </Comp>
  );
}

/**
 * The delay for an element that fades up on scroll. One on screen at load waits
 * `delay`; one below the fold starts as soon as it scrolls in, so reading is never
 * held up. The ref measures once at commit, before the whileInView observer fires.
 */
function useFirstScreenDelay(first: number) {
  const [delay, setDelay] = useState(first);
  const measured = useRef(false);
  const measure = useCallback((node: HTMLElement | null) => {
    if (!node || measured.current) return;
    measured.current = true;
    if (node.getBoundingClientRect().top >= window.innerHeight) setDelay(0);
  }, []);
  return [delay, measure] as const;
}

/**
 * A tile on the work board. Tiles on screen at load cascade in one after another,
 * in reading order; the rest reveal as they scroll in. Reduced motion renders the
 * tile plain and fully visible.
 */
export function RevealTile({ index, children }: { index: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const [delay, measure] = useFirstScreenDelay(index * STAGGER);
  if (reduce) return <>{children}</>;
  return (
    <motion.div
      ref={measure}
      initial={LOW}
      whileInView={SHOW}
      viewport={IN_VIEW}
      transition={{ duration: DURATION, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

// HOW SOON a block starts to reveal, relative to the scroll — the one knob to
// turn if body text lags behind a quick scroll. It's the BOTTOM of the in-view
// trigger's root margin:
//   • POSITIVE (e.g. "15%") starts the fade while the block is still that far
//     BELOW the fold, so the 2s reveal has a head start and reads as settled by
//     the time you reach it. Raise it if text still can't keep up.
//   • NEGATIVE ("-10%") waited until the block was already that far INTO view,
//     then began — which is why it trailed a brisk scroll.
// (To change the fade SPEED instead of its lead, that's DURATION in lib/motion.ts,
// but that token is shared with the hero + headers.)
const ENTER_LEAD = "25%";
const BLOCK_LOW = { opacity: 0, y: 16 } as const;
const BLOCK_VIEWPORT = { once: true, margin: `0px 0px ${ENTER_LEAD} 0px` } as const;

const BLOCK_TAGS = {
  div: motion.div,
  p: motion.p,
  h1: motion.h1,
  h2: motion.h2,
  h3: motion.h3,
  ul: motion.ul,
  ol: motion.ol,
  blockquote: motion.blockquote,
  hr: motion.hr,
} as const;

/**
 * Long-form content reveal. Each MDX block fades up the first time it scrolls
 * into view (or immediately if already visible on load), so the body content
 * follows the same entrance motion as the hero cascade — just triggered per
 * block on scroll instead of all at once.
 *
 * Only opacity + transform animate, so there is no layout shift: every block
 * occupies its final space and merely fades/rises into it. Reduced-motion
 * renders the plain element, fully visible.
 *
 * Delay policy: only blocks in the INITIAL viewport on load carry `DELAY.body`
 * so they trail the header. Blocks below the fold reveal with NO delay the
 * moment the reader scrolls to them, so mid-story reading is never held up.
 */
export function RevealBlock({
  as = "div",
  children,
  ...rest
}: {
  as?: keyof typeof BLOCK_TAGS;
  children?: ReactNode;
} & Record<string, unknown>) {
  const reduce = useReducedMotion();
  const [delay, measure] = useFirstScreenDelay(DELAY.body);

  // Headings carry an inline `.hl-mark` wrapper around their text: the side
  // document tab flashes a snug, text-width highlighter over the section title
  // when you jump to it (see src/lib/highlight.ts). Layout-inert — it's just a
  // target box for rough-notation to measure.
  const isHeading = as === "h1" || as === "h2" || as === "h3";
  const inner: ReactNode = isHeading ? (
    <span className="hl-mark">{children}</span>
  ) : (
    children
  );

  if (reduce) return createElement(as, rest, inner);

  const M = BLOCK_TAGS[as];
  // Entrance (framer) sits on M; the position-based edge-fade dim sits on an
  // inner wrapper so the two opacities multiply. The wrapper goes INSIDE M (not
  // around it) so M keeps its own margins — no collapsing surprises. Wrapper tag
  // matches the content model: a phrasing span for text headings/paragraphs, a
  // div for blockquote/media. Lists (ul/ol) and rules (hr) ride along undimmed.
  let content: ReactNode = inner;
  if (isHeading) {
    // `hl-host` is position:relative so rough-notation's absolutely-positioned
    // highlight SVG (inserted here, next to `.hl-mark`) anchors to THIS box —
    // right at the title — instead of bubbling up to the document. That keeps
    // the mark's coordinate space small and scroll-independent, so the flash's
    // clip-path wipe (src/lib/highlight.ts) works for sections anywhere down the
    // page, not just the first couple near the top.
    content = <span className="edge-fade block hl-host">{inner}</span>;
  } else if (as === "p") {
    content = <span className="edge-fade block">{inner}</span>;
  } else if (as === "blockquote" || as === "div") {
    content = <div className="edge-fade">{children}</div>;
  }

  return (
    <M
      ref={measure}
      initial={BLOCK_LOW}
      whileInView={SHOW}
      viewport={BLOCK_VIEWPORT}
      transition={{ duration: DURATION, ease: EASE_OUT, delay }}
      {...rest}
    >
      {content}
    </M>
  );
}
