"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useArrivedBySwitch } from "@/lib/languageSwitch";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useLocale, useTranslations } from "next-intl";
import { type HeroStackItem } from "./HeroGallery";
import { HeroWall, type WallPhoto } from "./hero/HeroWall";
import { HeroIdCard } from "./hero/HeroIdCard";
import { Highlighter } from "./Highlighter";
import { LinkButton } from "./LinkButton";
import { LoveLetterButton } from "./LoveLetter";
import { EASE_OUT } from "@/lib/motion";
import { HL_COLOR } from "@/lib/highlight";
import { RESUME_URLS, resumeLangFor } from "@/lib/links";
import { useResume } from "./ResumeModal";

// Reveal cadence: one header line every STEP ms, then the sub text and the CTA
// buttons each follow after LEDE_DELAY. Plays ONCE per viewport visit (no loop);
// replays when the hero leaves and re-enters. Keep the line tween duration
// (0.38s, below) STRICTLY < STEP so each line settles before the next steps in.
const STEP = 400;
const LEDE_DELAY = 400;

/** Everything the hero's wall and ID card show (page.tsx owns the content). */
export type HeroMedia = {
  /** The three taped photos, in taping order. */
  photos: WallPhoto[];
  /** The ID card's photo: the lightbox's last slide, plus the card's own 1x/2x. */
  portrait: HeroStackItem & { sq320: string; sq480: string };
};

// The ID card's printed name and title: the same in every language, as on the
// resume. Its call to action is translated.
const CARD = {
  name: "Daechan Kim",
  role: "Product Designer",
  strap: "DAECHAN KIM   •   PRODUCT DESIGNER   •   ",
};

// The headline's message keys, revealed one line at a time (step by step). The
// <mark> tag inside a message carries the "end-to-end" highlight, so each
// language can put it on whichever line its word order needs.
const HEADLINE = ["line1", "line2", "line3"] as const;

// Hand-drawn ellipse (viewBox 0 0 340 175): a single open loop with a tail at the
// top-right, echoing a marker scribble. pathLength=1 lets dashoffset draw it in.
const CIRCLE_PATH =
  "M185 30 C110 12 40 34 30 84 C18 132 96 158 180 157 C264 156 325 128 320 82 C316 45 250 27 178 27 C205 27 240 24 300 21";

// Thin the highlighter band (negative vertical padding) so it reads closer to the
// circle's line weight and stops bleeding into the neighbouring line.
const HL_PAD: [number, number] = [-4, 3];

/**
 * A word/phrase wrapped in the hand-drawn marker circle. The circle is a CSS-
 * positioned SVG (see `.hl-circle` in globals.css) that draws in via
 * stroke-dashoffset when `active`, sits behind the text (z-index), and scales in
 * `em` so it fits whatever it wraps.
 */
function MarkCircle({
  children,
  active,
}: {
  children: ReactNode;
  active: boolean;
}) {
  return (
    <span className="relative inline-block">
      {children}
      <svg
        className={`hl-circle${active ? " hl-circle-on" : ""}`}
        viewBox="0 0 340 175"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path d={CIRCLE_PATH} pathLength={1} stroke={HL_COLOR} />
      </svg>
    </span>
  );
}

/**
 * Hero headline. The header lines reveal one at a time (step by step), then the
 * sub text and finally the two CTA buttons ride in. Once everything has settled,
 * a single yellow annotation pass draws four marks in sequence: a circle on
 * "end-to-end" and a Highlighter over "product designer" (headline), then a
 * circle on "3+" and a Highlighter over "B2B2C startup and global client work"
 * (sub text). In sync with the text, the wall on the right builds (HeroWall):
 * each header line tapes a photo up, the sub text drops the 3D ID card in from
 * above the page (HeroIdCard), and the CTA buttons arrive with their wall
 * counterparts, the envelope and the resume. The sequence plays ONCE per
 * viewport visit (IntersectionObserver replays on re-entry; plays on mount so it
 * never waits on the observer); it never loops. Reduced motion → everything
 * static. After a language switch it starts finished, until it leaves the screen.
 */
export function HeroHeadline({ media }: { media: HeroMedia }) {
  const reduce = useReducedMotion();
  const t = useTranslations("Hero");
  const tNav = useTranslations("Nav");
  const resume = useResume();
  const resumeUrl = RESUME_URLS[resumeLangFor(useLocale())];
  const card = { ...CARD, cta: `${t("cardCta")}  →` };
  const containerRef = useRef<HTMLDivElement>(null);
  // Reveal steps: one per header line, then the sub text, then the buttons.
  const total = HEADLINE.length + 2;
  const arrived = useArrivedBySwitch();
  const [count, setCount] = useState(arrived ? total : 0);
  // Scripts are running. Until then the buttons are not inert, so they work without.
  const [ready, setReady] = useState(arrived);
  // How many of the four annotation marks have drawn in (0..4).
  const [markStep, setMarkStep] = useState(arrived ? 4 : 0);
  // Nothing plays while the sequence is still as the last page left it.
  const [settled, setSettled] = useState(arrived);
  // The wall's element: the ID card frames itself off it.
  const [wall, setWall] = useState<HTMLDivElement | null>(null);
  // Hovering a CTA lifts its counterpart on the wall (instead of the page-wide
  // envelope the footer CTA raises).
  const [ctaHover, setCtaHover] = useState<"letter" | "resume" | null>(null);

  useEffect(() => {
    setReady(true);
    if (reduce) {
      setCount(total);
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    let n = 0;
    let t: ReturnType<typeof setTimeout>;
    const build = () => {
      n += 1;
      setCount(n);
      if (n < total) {
        const nextIsLine = n + 1 <= HEADLINE.length;
        t = setTimeout(build, nextIsLine ? STEP : LEDE_DELAY);
      }
      // n === total → sequence complete; stop (no loop).
    };
    const play = () => {
      clearTimeout(t);
      // First line shows immediately so the hero never starts blank; the rest
      // step in on the timer.
      n = 1;
      setCount(1);
      t = setTimeout(build, STEP);
    };
    const reset = () => {
      clearTimeout(t);
      n = 0;
      setCount(0);
      setSettled(false);
    };

    // Play on mount, so the hero never stays blank waiting on the observer.
    if (arrived) setCount(total);
    else play();

    // The observer only handles LEAVING (reset) and RE-ENTERING (replay).
    let visible = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!visible) {
            visible = true;
            play();
          }
        } else if (visible) {
          visible = false;
          reset();
        }
      },
      { threshold: 0 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(t);
    };
  }, [reduce, total, arrived]);

  const ledeShown = count > HEADLINE.length;
  const buttonsShown = count > HEADLINE.length + 1;

  // Draw the four marks only after the sub text has settled (rough-notation
  // measures the final box). Staggered in reading order; reduced motion draws
  // all at once. Cleared when the hero resets / leaves view.
  useEffect(() => {
    if (!ledeShown) {
      setMarkStep(0);
      return;
    }
    if (reduce) {
      setMarkStep(4);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const base = 380; // let the sub-text fade settle before measuring
    const step = 220;
    [1, 2, 3, 4].forEach((n, i) => {
      timers.push(setTimeout(() => setMarkStep((m) => Math.max(m, n)), base + i * step));
    });
    return () => timers.forEach(clearTimeout);
  }, [ledeShown, reduce]);

  const hlDuration = reduce || settled ? 0 : 550;
  // A highlighted phrase that draws once the mark sequence passes `after`.
  const marked = (after: number) =>
    function Marked(chunks: ReactNode) {
      return (
        <Highlighter
          active={markStep > after}
          animationDuration={hlDuration}
          padding={HL_PAD}
        >
          {chunks}
        </Highlighter>
      );
    };

  return (
    <div
      ref={containerRef}
      className="flex w-full flex-col gap-6 lg:flex-row lg:items-start lg:gap-16"
    >
      <div className="flex flex-1 flex-col items-start min-w-0">
        <h1 className="text-display relative hl-behind break-keep">
          {/* Header — lines step in one at a time at counts 1..N. One line
              carries the "end-to-end" highlight.
              Opacity-only (no y-transform): the highlighter (rough-notation)
              measures and anchors its SVG to the line, so a transform on the line
              would throw the mark off-position. */}
          {HEADLINE.map((key, i) => (
            <motion.span
              key={key}
              className="block"
              initial={false}
              animate={{ opacity: i < count ? 1 : 0 }}
              transition={reduce ? { duration: 0 } : { duration: 0.38, ease: EASE_OUT }}
            >
              {t.rich(key, { mark: marked(0) })}
            </motion.span>
          ))}
        </h1>

        {/* Sub text — fades in a beat after the last header line, then its marks
            draw. Opacity-only (no y-transform) and position:relative on purpose:
            the highlighter (rough-notation) measures each phrase's box and anchors
            its SVG here, so the phrases must never move under it. */}
        <motion.div
          className="relative mt-8 hl-behind break-keep max-w-[40rem]"
          initial={false}
          animate={{ opacity: ledeShown ? 1 : 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.55, ease: EASE_OUT }}
        >
          <p className="text-sub-display text-fg-muted dark:text-fg">
            {t.rich("intro", {
              circle: (chunks) => (
                <MarkCircle active={markStep > 1}>{chunks}</MarkCircle>
              ),
              mark1: marked(2),
              mark2: marked(3),
            })}
          </p>
          <p className="text-sub-display mt-4 text-fg-muted dark:text-fg">
            {t("goal")}
          </p>
        </motion.div>

        {/* CTA buttons — the final step, after the sub text. */}
        <motion.div
          className="mt-8 flex flex-wrap items-center gap-6"
          initial={false}
          animate={{ opacity: buttonsShown ? 1 : 0, y: buttonsShown ? 0 : 16 }}
          transition={reduce ? { duration: 0 } : { duration: 0.55, ease: EASE_OUT }}
          inert={ready && !buttonsShown}
        >
          {/* Hovering this raises the page-wide envelope stage (see
              EnvelopeStage); clicking it continues the intro and opens the letter. */}
          <LoveLetterButton arrow="right" onHoverChange={(on) => setCtaHover(on ? "letter" : null)} />
          {/* Resume lives on Firebase Storage (media/about/), not public/ —
              App Hosting serves no public/ paths. See docs/MEDIA-PIPELINE.md.
              Stays a real <a href> to the PDF so modifier / middle click and a
              no-JS visit still reach the file; a plain click opens the viewer
              modal instead (same as the nav pill's Resume). */}
          {/* Hover lifts the resume on the wall (layout-neutral wrapper). */}
          <span className="contents" onMouseEnter={() => setCtaHover("resume")} onMouseLeave={() => setCtaHover(null)}>
            <LinkButton
              href={resumeUrl}
              external
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                resume?.open("hero");
              }}
            >
              {tNav("resume")}
            </LinkButton>
          </span>
        </motion.div>
      </div>

      {/* Right — the wall. Photos tape up on lines 1–3; the envelope and the
          resume arrive with the CTA buttons (count 5). */}
      <HeroWall
        photos={media.photos}
        portrait={media.portrait}
        step={count}
        notes={{ letter: t("letterNote"), resume: tNav("resume") }}
        card={card}
        hovered={ctaHover}
        onWallElement={setWall}
      />

      {/* The ID card hangs in front of the wall from a canvas that spans the
          whole hero section (the nearest positioned ancestor, page.tsx), and
          drops in on the sub-text beat. */}
      <HeroIdCard
        wall={wall}
        dropped={ledeShown}
        photo={{ sq320: media.portrait.sq320, sq480: media.portrait.sq480 }}
        labels={card}
      />
    </div>
  );
}
