"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useKeptState, useSkipEntrance } from "@/lib/languageSwitch";
import { ArrowRight } from "iconoir-react";
import { useTranslations } from "next-intl";
import { EASE_OUT } from "@/lib/motion";
import { takeTabUnlocked } from "@/lib/unlockedTab";

/**
 * A protected article's opening, and the password block over it. The opening is
 * public. The rest is not in this page: the server checks the password (/api/unlock),
 * and then the whole article arrives from `<this address>/open` while the rest of the
 * page stays in place.
 *
 * After the reader dwells DWELL_MS or scrolls, whichever comes first, the opening
 * fades into a progressive blur, sharp at the top. The block then appears where the
 * blur begins, follows the screen and stops at the opening's edges.
 */

const DWELL_MS = 3000; // blur after this long on the page…
const BLUR_PX = 12; // …strength of the blur…
const RAMP_PX = 140; // …and the distance from sharp to blurred at the top.
const PROMPT_DELAY_MS = 2000; // the block trails the blur by this long, then slides up.

// The veil reaches past the opening by --feather and fades out over that distance,
// so blurred images dissolve into the margins instead of ending in a straight cut.
const MASK = [
  `linear-gradient(to bottom, transparent 0, #000 ${RAMP_PX}px, #000 calc(100% - var(--feather)), transparent 100%)`,
  "linear-gradient(to right, transparent 0, #000 var(--feather), #000 calc(100% - var(--feather)), transparent 100%)",
].join(", ");
// The opening itself runs out at the bottom, since the article goes on.
const END_MASK = "linear-gradient(to bottom, #000 calc(100% - 200px), transparent 100%)";

type Failure = "wrong" | "limited" | "unavailable";
const FAILURES: Record<number, Failure> = { 400: "wrong", 401: "wrong", 429: "limited" };

export function PasswordGate({ children }: { children: ReactNode }) {
  const skip = useSkipEntrance();
  const t = useTranslations("Gate");
  const router = useRouter();
  const pathname = usePathname();

  const [gated, setGated] = useKeptState("gated", false);
  const [showPrompt, setShowPrompt] = useKeptState("gate-prompt", false);
  const [value, setValue] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [attempt, setAttempt] = useState(0); // bump → replays the shake
  const [checking, setChecking] = useState(false);
  const [opening, startOpening] = useTransition();
  const submitted = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Not the site's own router: its curtain would cover the page.
  const open = () =>
    startOpening(() => router.replace(`${pathname}/open`, { scroll: false }));

  useEffect(() => {
    if (takeTabUnlocked()) open();
    const gate = () => setGated(true);
    const timer = setTimeout(gate, DWELL_MS);
    const intents = ["scroll", "wheel", "touchmove"] as const;
    for (const type of intents) window.addEventListener(type, gate, { once: true, passive: true });
    return () => {
      clearTimeout(timer);
      for (const type of intents) window.removeEventListener(type, gate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  useEffect(() => {
    if (!gated) return;
    const id = setTimeout(() => setShowPrompt(true), PROMPT_DELAY_MS);
    return () => clearTimeout(id);
  }, [gated, setShowPrompt]);

  const fail = (reason: Failure) => {
    setFailure(reason);
    setValue("");
    setAttempt((a) => a + 1);
    inputRef.current?.focus({ preventScroll: true });
  };

  // Still here after opening: the server sent the reader back, for example because
  // the browser refuses cookies.
  useEffect(() => {
    if (opening || !submitted.current) return;
    submitted.current = false;
    fail("unavailable");
  }, [opening]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking || opening || !value) return;
    setChecking(true);
    const status = await fetch("/api/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: value }),
    }).then((res) => res.status, () => 0);
    setChecking(false);
    if (status !== 200) return fail(FAILURES[status] ?? "unavailable");
    open();
    submitted.current = true;
  };

  return (
    // The min height keeps the block inside when the opening is short.
    <div data-gate className="relative min-h-[28rem]">
      {/* Out of reach of clicks and the keyboard once it is blurred. */}
      <div inert={gated} style={{ maskImage: END_MASK, WebkitMaskImage: END_MASK }}>
        {children}
      </div>

      {/* The veil: a blur plus a fill in the page's color, since blur alone still
          lets text edges through. The feather fits the 20px page gutter on phones
          and the 80px gap above the colophon. */}
      {gated ? (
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
          initial={skip ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      ) : null}

      {/* The password block. It is sticky inside its track: it holds the middle of
          the screen (14rem is about its height) and stops at either end. It never
          takes focus by itself: it is often below the fold when it appears, and a
          focused field there would swallow the reader's scroll keys. */}
      {showPrompt ? (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-start justify-center"
          style={{ top: RAMP_PX }}
        >
          {/* Slides up + fades in. `x` carries the wrong-password shake on its own
              timing. */}
          <motion.div
            role="region"
            aria-labelledby="gate-title"
            className="pointer-events-auto sticky top-[max(5rem,calc(50svh-7rem))] w-[min(400px,100%)] border border-hairline bg-canvas p-7 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.35)]"
            initial={skip ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0, x: attempt ? [0, -6, 6, -5, 5, 0] : 0 }}
            transition={{ duration: 1.0, ease: EASE_OUT, x: { duration: 0.4 } }}
          >
            <h2 id="gate-title" className="text-h3 text-fg">
              {t("title")}
            </h2>
            <p className="text-body mt-1 mb-5 text-fg-muted">{t("subtitle")}</p>

            <form onSubmit={submit} className="flex items-end gap-4">
              <input
                ref={inputRef}
                type="password"
                autoComplete="off"
                maxLength={200}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setFailure(null);
                }}
                placeholder={t("placeholder")}
                aria-label={t("placeholder")}
                aria-invalid={failure === "wrong"}
                className="text-body min-w-0 flex-1 rounded-none border-b border-control bg-transparent px-0 py-2 text-fg outline-none placeholder:text-fg-muted focus:border-fg"
              />
              {/* Same control as the Love letter CTA: a text link with a hairline
                  underline + the in-app forward arrow, not a filled pill. */}
              <button
                type="submit"
                aria-disabled={checking || opening}
                className="link-button hairline-b shrink-0 aria-disabled:opacity-50"
              >
                <span>{t("unlock")}</span>
                <ArrowRight aria-hidden />
              </button>
            </form>

            <p role="alert" className="text-note mt-2.5 min-h-[18px] text-danger">
              {failure ? t(failure) : ""}
            </p>
          </motion.div>
        </div>
      ) : null}
    </div>
  );
}
