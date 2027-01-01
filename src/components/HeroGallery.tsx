"use client";

import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, MotionConfig } from "framer-motion";
import { useTranslations } from "next-intl";
import { NavArrowLeft, NavArrowRight, Xmark } from "iconoir-react";
import { EASE_SOFT } from "@/lib/motion";

// One lightbox slide. `full` is the image shown here (empty → a placeholder
// slide); `src` is a small version of the same photo. `w`/`h` are its natural
// pixel size. `headline` is the large main line (h2) on the left (may be "");
// `caption` is the supplementary line on the right and doubles as the alt text.
export type HeroStackItem = {
  src: string;
  full: string;
  headline: string;
  caption: string;
  w?: number;
  h?: number;
};


/**
 * Lightbox gallery for the hero image stack. Portals to <body> at z-[60] (above
 * both navs), over a frosted white backdrop. On open
 * it plays a staged entrance — backdrop first, then the full-res image, then the
 * caption — and pages across all items (prev/next, arrow keys). Escape + backdrop
 * close, body scroll-lock, and focus is moved into the dialog (with a Tab trap)
 * and restored to the trigger on close.
 */
export function HeroGallery({
  items,
  index,
  onClose,
  onIndexChange,
}: {
  items: HeroStackItem[];
  index: number | null;
  onClose: () => void;
  onIndexChange: (i: number) => void;
}) {
  const t = useTranslations("Gallery");
  const open = index !== null;
  const dialogRef = useRef<HTMLDivElement>(null);

  const go = useCallback(
    (dir: number) => {
      if (index === null) return;
      onIndexChange((index + dir + items.length) % items.length);
    },
    [index, items.length, onIndexChange],
  );

  useEffect(() => {
    if (!open) return;
    // Move focus into the dialog; restore it to the trigger on close. Apart from the
    // key handler below, which changes with every image, so focus stays on Next.
    const prevFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "ArrowRight") {
        go(1);
        return;
      }
      if (e.key === "ArrowLeft") {
        go(-1);
        return;
      }
      // Trap Tab within the dialog's focusable controls.
      if (e.key === "Tab" && dialog) {
        const f = dialog.querySelectorAll<HTMLElement>(
          'button, a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (f.length === 0) return;
        const first = f[0];
        const last = f[f.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === dialog)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, go, onClose]);

  if (!open || typeof document === "undefined") return null;
  const item = items[index];

  return createPortal(
    <MotionConfig reducedMotion="user">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="fixed inset-0 z-[60] flex items-center justify-center outline-none"
        role="dialog"
        aria-modal="true"
        aria-label={t("label")}
      >
        {/* Backdrop — frosted white, introduced first. */}
        <motion.button
          type="button"
          aria-label={t("closeGallery")}
          className="absolute inset-0 bg-canvas/75 backdrop-blur-xl"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, ease: EASE_SOFT }}
        />

        {/* Controls */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="absolute right-5 top-5 z-10 text-fg-muted transition-colors hover:text-fg"
        >
          <Xmark width={28} height={28} />
        </button>
        {items.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t("previous")}
              className="absolute left-4 top-1/2 z-10 -translate-y-1/2 text-fg-muted transition-colors hover:text-fg"
            >
              <NavArrowLeft width={40} height={40} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t("next")}
              className="absolute right-4 top-1/2 z-10 -translate-y-1/2 text-fg-muted transition-colors hover:text-fg"
            >
              <NavArrowRight width={40} height={40} />
            </button>
          </>
        ) : null}

        <figure className="relative mx-14 flex w-full max-w-3xl flex-col items-center gap-5">
          {/* Image — enters after the backdrop. */}
          <motion.div
            className="overflow-hidden bg-canvas shadow-md"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: EASE_SOFT, delay: 0.28 }}
          >
            {item.full ? (
              // Plain <img>: full-res, natural aspect, no optimizer dependency.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.full}
                alt={item.caption}
                className="block max-h-[78vh] w-auto max-w-full object-contain"
              />
            ) : (
              <div className="flex aspect-[4/3] w-[min(90vw,768px)] items-center justify-center bg-surface-subtle text-fg-muted">
                {item.caption}
              </div>
            )}
          </motion.div>

          {/* Text box — enters last. Two columns spanning the image width: the
              main line (h2) on the left, and the image description beneath the
              counter on the right. The description is `text-note` (12px, sentence
              case) like every other image caption — NOT `text-caption`, which is
              the ALL-CAPS label token. Counter and description are both 12px; the
              counter and the description share the muted ink. */}
          <motion.figcaption
            className="grid w-full grid-cols-1 items-start gap-x-10 gap-y-4 sm:grid-cols-2"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_SOFT, delay: 0.5 }}
          >
            {/* Left — main line, h2 style (system ink, not pure black). */}
            {item.headline ? (
              <p className="text-h2 text-fg text-balance">{item.headline}</p>
            ) : (
              <span aria-hidden />
            )}

            {/* Right — image counter (lowest tier), then supplementary text. */}
            <div className="sm:text-right">
              <p className="text-caption text-fg-muted">
                {index + 1}/{items.length}
              </p>
              {item.caption ? (
                <p className="text-note text-fg-muted mt-2">{item.caption}</p>
              ) : null}
            </div>
          </motion.figcaption>
        </figure>
      </div>
    </MotionConfig>,
    document.body,
  );
}
