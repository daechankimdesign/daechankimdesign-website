/**
 * The hero wall's behaviour, driven imperatively on the DOM HeroWall renders:
 * the per-visit arrangement, the taping sequence, the handwriting on the wall
 * and its arrows, and the hover tilt + tape peel. Kept out of React state on
 * purpose: everything here is per-frame / per-pointer-move work, and it writes
 * only data-* attributes and inline custom properties, which React never
 * touches (see hero-wall.css).
 *
 * This file starts it all and tapes the papers up in step with the hero. The
 * rest is in ./wall/.
 */

import { arrange, arrangeAs, readArrangement, type Arrangement } from "./wall/arrange";
import { createHover } from "./wall/hover";
import { createNotes } from "./wall/notes";
import { findParts } from "./wall/parts";
import { createTaping } from "./wall/taping";

export type WallController = {
  /** The hero's reveal counter (HeroHeadline): 0 resets, 1–3 tape the photos,
   *  5 tapes the envelope and the resume. */
  setStep: (step: number) => void;
  /** Lift an item as if hovered: the hero CTAs point at their wall counterparts. */
  setHover: (kind: "letter" | "resume", hovered: boolean) => void;
  arrangement: () => Arrangement;
  destroy: () => void;
};

/** `as`: a finished wall to take over, every paper already up in its place. */
export function createWall(
  root: HTMLElement,
  { reduce, as }: { reduce: boolean; as?: Arrangement | null },
): WallController {
  const parts = findParts(root, { reduce });
  const { items, photos, letter, resume } = parts;
  const notes = createNotes(parts);
  const { layoutNotes } = notes;
  const { pin, unpin } = createTaping(parts, notes);
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };

  // Lines 1–3 each tape a photo; the CTAs (step 5) arrive with their wall
  // counterparts, the envelope and then the resume.
  let step = 0;
  const setStep = (next: number) => {
    if (next <= 0) {
      timers.forEach(clearTimeout);
      timers.clear();
      items.forEach(unpin);
    } else {
      photos.slice(0, Math.min(next, photos.length)).forEach((el) => pin(el));
      if (next >= 5) {
        if (letter) pin(letter);
        if (resume) {
          if (reduce || step >= 5) pin(resume);
          else later(() => pin(resume), 120);
        }
      }
    }
    step = next;
  };

  const hover = createHover(parts);

  if (as?.length === items.length) arrangeAs(items, as);
  else arrange(items);
  layoutNotes();
  if (as) {
    items.forEach((el) => pin(el, true));
    step = 5;
  }
  const ro = new ResizeObserver(layoutNotes);
  ro.observe(root);
  // Note widths change once the handwriting font arrives.
  document.fonts.addEventListener("loadingdone", layoutNotes);

  return {
    setStep,
    setHover: (kind, hovered) => {
      const el = kind === "letter" ? letter : resume;
      const h = el && hover.hovers.get(el);
      if (h) (hovered ? h.enter : h.leave)();
    },
    arrangement: () => readArrangement(items),
    destroy: () => {
      timers.forEach(clearTimeout);
      hover.stop();
      ro.disconnect();
      document.fonts.removeEventListener("loadingdone", layoutNotes);
      items.forEach((el) => el.getAnimations({ subtree: true }).forEach((a) => a.cancel()));
    },
  };
}
