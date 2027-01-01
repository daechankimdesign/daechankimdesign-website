import type { Thing } from "../thing";

export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode) => r.querySelector<T>(s)!;
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode) => [...r.querySelectorAll<T>(s)];
export const face = (el: HTMLElement) => $(".pp-face", el);

/** What the mat's modules share: its elements, everything lying on it, and the
 *  size of one grid cell, which layout() sets. */
export function findParts(mat: HTMLElement, { reduce, signal }: { reduce: boolean; signal: AbortSignal }) {
  const stripEls = $$(".pp-strip", mat), index = $(".pp-index", mat);
  return {
    mat, reduce, signal, stripEls, index,
    desk: $(".pp-desk", mat), ipad: $(".pp-ipad", mat), screen: $(".pp-screen", mat), pile: $(".pp-pile", mat),
    strips: $(".pp-strips", mat), print: $<SVGSVGElement>(".pp-print-lines", mat),
    textEls: [...stripEls, index],
    things: new Map<HTMLElement, Thing>(),
    cell: 0,
  };
}
export type Parts = ReturnType<typeof findParts>;
