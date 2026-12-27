"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { ArrowRight } from "iconoir-react";
import { useTranslations } from "next-intl";
import { EASE_OUT } from "@/lib/motion";

/**
 * Soft password gate for a project's body (see src/lib/protected.ts — deterrent,
 * not real security). It wraps ONLY the article, so the demo frame and the title
 * above it stay open. After the reader dwells DWELL_MS or scrolls — whichever
 * first — the body fades into a PROGRESSIVE blur (sharp where they landed, fading
 * into blur below, via a masked backdrop-filter veil) and a password block
 * appears where the blur begins. The block follows the screen while the article
 * is in view and stops at the article's edges, so it never covers anything else.
 * A correct password (checked as a SHA-256 hash) clears the gate and is remembered
 * for the tab session.
 *
 * Deterministic first render: server + first client render are always UNGATED, so
 * there is no hydration mismatch; the trigger arms on mount. If the session
 * already unlocked this slug, it never gates.
 */

const DWELL_MS = 3000; // gate after this long on the page…
const BLUR_PX = 12; // …strength of the gate blur…
const RAMP_PX = 140; // …and the sharp→blur fade distance at the top of the body.
const PROMPT_DELAY_MS = 2000; // the prompt trails the blur by this long, then slides up.

// The veil reaches past the article by --feather and fades out over that distance,
// so blurred images dissolve into the margins instead of ending in a straight cut.
const MASK = [
  `linear-gradient(to bottom, transparent 0, #000 ${RAMP_PX}px, #000 calc(100% - var(--feather)), transparent 100%)`,
  "linear-gradient(to right, transparent 0, #000 var(--feather), #000 calc(100% - var(--feather)), transparent 100%)",
].join(", ");

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function ProtectedContent({
  slug,
  hash,
  children,
}: {
  slug: string;
  /** SHA-256 hex of the password for this slug. */
  hash: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const t = useTranslations("Gate");
  const storeKey = `pw-unlocked:${slug}`;

  const [unlocked, setUnlocked] = useState(false);
  const [gated, setGated] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0); // bump → replays the shake
  const inputRef = useRef<HTMLInputElement>(null);

  // Arm the trigger on mount (never during SSR → no hydration flip). If this slug
  // was already unlocked this session, stay open.
  useEffect(() => {
    if (sessionStorage.getItem(storeKey) === "1") {
      setUnlocked(true);
      return;
    }
    const timer = setTimeout(() => setGated(true), DWELL_MS);
    const onIntent = () => {
      clearTimeout(timer);
      setGated(true);
    };
    const opts = { once: true, passive: true } as const;
    window.addEventListener("scroll", onIntent, opts);
    window.addEventListener("wheel", onIntent, opts);
    window.addEventListener("touchmove", onIntent, opts);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onIntent);
      window.removeEventListener("wheel", onIntent);
      window.removeEventListener("touchmove", onIntent);
    };
  }, [storeKey]);

  // The prompt trails the blur by PROMPT_DELAY_MS, then slides up (see below).
  useEffect(() => {
    if (!(gated && !unlocked)) {
      setShowPrompt(false);
      return;
    }
    const id = setTimeout(() => setShowPrompt(true), PROMPT_DELAY_MS);
    return () => clearTimeout(id);
  }, [gated, unlocked]);

  const active = gated && !unlocked;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    let ok = false;
    try {
      ok = (await sha256Hex(value)) === hash;
    } catch {
      ok = false; // crypto.subtle needs a secure context (https/localhost)
    }
    if (ok) {
      sessionStorage.setItem(storeKey, "1");
      setUnlocked(true);
      setGated(false);
      setShowPrompt(false);
      setError(false);
    } else {
      setError(true);
      setValue("");
      setAttempt((a) => a + 1);
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    // The min height keeps the block inside the wrapper when the article is short.
    // data-gated: the gate stays shut without scripts (see lib/static-css.ts).
    <div data-gated className={active ? "relative min-h-[28rem]" : "relative"}>
      {/* The article. Non-interactive + unselectable while gated (a small
          deterrent against clicking links or selecting the blurred text out). */}
      <div className={active ? "pointer-events-none select-none" : undefined}>
        {children}
      </div>

      {/* Progressive frost veil — a masked backdrop-filter (blur) PLUS a
          theme-aware `bg-canvas/70` fill, so the content is genuinely blocked, not
          just blurred (blur alone still reads the text edges through). The mask
          ramps both from transparent at the top (sharp where the reader landed)
          into full frost going down, and fades it out past the other three sides.
          The feather fits the 20px page gutter on phones and the 80px gap above
          the colophon. Scrolls with the content. */}
      {active ? (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-x-[calc(var(--feather)*-1)] top-0 bottom-[calc(var(--feather)*-1)] z-10 bg-canvas/70 [--feather:20px] md:[--feather:40px]"
          style={{
            backdropFilter: `blur(${BLUR_PX}px)`,
            WebkitBackdropFilter: `blur(${BLUR_PX}px)`,
            maskImage: MASK,
            WebkitMaskImage: MASK,
            maskComposite: "intersect",
            WebkitMaskComposite: "source-in",
          }}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      ) : null}

      {/* The password block. Its track spans the veiled part of the article, from
          where the veil reaches full strength to the end. The block is sticky
          inside it: it holds the middle of the screen (14rem is about its height)
          and stops at either end of the track. It never takes focus by itself: it
          is often below the fold when it appears, and a focused field there would
          swallow the reader's scroll keys. */}
      {showPrompt ? (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-start justify-center"
          style={{ top: RAMP_PX }}
        >
          {/* Trails the blur by PROMPT_DELAY_MS, then slides up + fades in. `x`
              carries the wrong-password shake on its own timing. */}
          <motion.div
            role="region"
            aria-labelledby="gate-title"
            className="pointer-events-auto sticky top-[max(5rem,calc(50svh-7rem))] w-[min(400px,100%)] border border-hairline bg-canvas p-7 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.35)]"
            initial={reduce ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0, x: attempt ? [0, -6, 6, -5, 5, 0] : 0 }}
            transition={{ duration: 1.0, ease: EASE_OUT, x: { duration: 0.4 } }}
          >
            <h3 id="gate-title" className="text-h3 text-fg">
              {t("title")}
            </h3>
            <p className="text-body mt-1 mb-5 text-fg-muted">{t("subtitle")}</p>

            <form onSubmit={submit} className="flex items-end gap-4">
              <input
                ref={inputRef}
                type="password"
                autoComplete="off"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (error) setError(false);
                }}
                placeholder={t("placeholder")}
                aria-label={t("placeholder")}
                aria-invalid={error}
                className="text-body min-w-0 flex-1 rounded-none border-b border-hairline bg-transparent px-0 py-2 text-fg outline-none focus:border-fg"
              />
              {/* Same control as the Love letter CTA: a text link with a hairline
                  underline + the in-app forward arrow, not a filled pill. */}
              <button type="submit" className="link-button hairline-b shrink-0">
                <span>{t("unlock")}</span>
                <ArrowRight aria-hidden />
              </button>
            </form>

            <p
              role="alert"
              className="text-note mt-2.5 min-h-[18px]"
              style={{ color: error ? "#c0392b" : "transparent" }}
            >
              {error ? t("error") : ""}
            </p>
          </motion.div>
        </div>
      ) : null}
    </div>
  );
}
