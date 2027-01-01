import type { Parts } from "./parts";

/**
 * Stacking while hovering. The paper being pointed at is always on top; a
 * paper just left stays above the rest while it eases back, the most
 * recently left highest, and only drops to its own layer (its slot's
 * z-index) once it lies flat again. So leaving one paper for an overlapping
 * one never leaves the old one covering the new.
 */
export function createStacking({ items }: Parts) {
  const Z_HOVER = 9;
  const Z_LEAVING = 8;
  let order = 0;
  const leaving = new Map<HTMLElement, number>();
  const restack = () => {
    // The most recently left paper sits just under the hovered one; any older
    // ones still easing back sit one layer lower.
    const newest = Math.max(0, ...leaving.values());
    leaving.forEach((n, el) => {
      el.style.zIndex = String(n === newest ? Z_LEAVING : Z_LEAVING - 1);
    });
  };

  return {
    toTop(el: HTMLElement) {
      leaving.delete(el);
      items.forEach((o) => {
        if (o !== el && o.style.zIndex === String(Z_HOVER)) {
          leaving.set(o, ++order);
        }
      });
      el.style.zIndex = String(Z_HOVER);
      restack();
    },
    leave(el: HTMLElement) {
      if (el.style.zIndex !== String(Z_HOVER)) return;
      leaving.set(el, ++order);
      restack();
    },
    /** Lying flat again: back to its own layer. */
    settle(el: HTMLElement) {
      leaving.delete(el);
      el.style.zIndex = "";
    },
  };
}
