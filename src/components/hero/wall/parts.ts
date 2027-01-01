type Kind = "photo" | "letter" | "resume";
export type Slot = "s1" | "s2" | "s3" | "s4" | "s5";
export type Spring = { x: number; v: number; to: number };
export type Tilt = { layer: HTMLElement; rx: Spring; ry: Spring; s: Spring; tx: Spring; ty: Spring; rz: Spring; live: boolean; peeled: boolean };

/** How the tape is laid, the first time and again after a hover. */
export const EASE_TAPE = "cubic-bezier(0.25, 0.8, 0.25, 1)";

/** What the wall's modules share: its elements, and how each paper is tilted. */
export function findParts(root: HTMLElement, { reduce }: { reduce: boolean }) {
  const hero = root.closest("section") ?? root;
  const items = [...root.querySelectorAll<HTMLElement>("[data-item]")];
  const kindOf = (el: HTMLElement) => el.dataset.kind as Kind;
  const photos = items.filter((el) => kindOf(el) === "photo");
  const letter = items.find((el) => kindOf(el) === "letter");
  const resume = items.find((el) => kindOf(el) === "resume");
  return { root, hero, items, photos, letter, resume, reduce, tilts: new Map<HTMLElement, Tilt>() };
}
export type Parts = ReturnType<typeof findParts>;
