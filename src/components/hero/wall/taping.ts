import type { Notes } from "./notes";
import { EASE_TAPE, type Parts } from "./parts";

const EASE_PRESS = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const HELD_SHADOW = "0 0 0 0.5px rgb(0 0 0 / 0.05), 10px 30px 40px -12px rgb(var(--hw-ink) / var(--hw-sh-b))";
const HELD_FILTER =
  "drop-shadow(0 0 0 transparent) drop-shadow(6px 18px 14px rgb(var(--hw-ink) / var(--hw-sh-b))) drop-shadow(10px 30px 24px rgb(var(--hw-ink) / var(--hw-sh-a)))";

/** Taping: pressed onto the wall, then the tape is laid across the top. */
export function createTaping({ tilts, reduce }: Parts, { showNote, hideNote }: Notes) {
  const pinned = new Set<HTMLElement>();
  const pin = (el: HTMLElement, instant = reduce) => {
    if (pinned.has(el)) return;
    pinned.add(el);
    if (instant) {
      el.dataset.pinned = "";
      showNote(el, true);
      return;
    }
    const cs = getComputedStyle(el);
    const r = parseFloat(cs.getPropertyValue("--r")) || 0;
    const tr = parseFloat(cs.getPropertyValue("--tr")) || 0;
    const surface = el.querySelector<HTMLElement>(".hw-paper, .hw-art");
    const tape = el.querySelector<HTMLElement>(".hw-tape");
    const lift = el.querySelector<HTMLElement>(".hw-lift");
    const body = el.animate(
      [
        { opacity: 0, transform: `translate(8px, -26px) rotate(${r + 7}deg) scale(1.14)` },
        { opacity: 1, transform: `translate(0, 2px) rotate(${r - 0.6}deg) scale(0.986)`, offset: 0.62 },
        { transform: `translate(0, 0) rotate(${r + 0.25}deg) scale(1.003)`, offset: 0.84 },
        { opacity: 1, transform: `rotate(${r}deg)` },
      ],
      { duration: 440, easing: EASE_PRESS, fill: "both" },
    );
    if (surface?.classList.contains("hw-paper")) {
      surface.animate([{ boxShadow: HELD_SHADOW }, { boxShadow: getComputedStyle(surface).boxShadow }], { duration: 380, easing: "ease-out", fill: "backwards" });
    } else if (surface) {
      surface.animate([{ filter: HELD_FILTER }, { filter: getComputedStyle(surface).filter }], { duration: 380, easing: "ease-out", fill: "backwards" });
    }
    lift?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 340, fill: "backwards" });
    const base = `translate(-50%, -46%) rotate(${tr}deg)`;
    tape?.animate(
      [
        { opacity: 0, transform: `${base} translateY(-5px) scale(1.06)`, clipPath: "inset(0 100% 0 0)" },
        { opacity: 1, transform: `${base} scale(1.01)`, clipPath: "inset(0 30% 0 0)", offset: 0.45 },
        { opacity: 1, transform: base, clipPath: "inset(0 0 0 0)" },
      ],
      { duration: 260, delay: 220, easing: EASE_TAPE, fill: "both" },
    );
    body.finished.then(
      () => {
        if (!pinned.has(el)) return;
        el.dataset.pinned = "";
        el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        showNote(el);
      },
      () => {},
    );
  };
  const unpin = (el: HTMLElement) => {
    pinned.delete(el);
    el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    delete el.dataset.pinned;
    hideNote(el);
    const t = tilts.get(el);
    if (t) {
      [t.rx, t.ry, t.tx, t.ty, t.rz].forEach((p) => (p.x = p.to = p.v = 0));
      t.s.v = 0;
      t.s.x = t.s.to = 1;
      t.live = false;
      t.peeled = false;
      t.tape?.cancel();
      t.tape = null;
      t.layer.style.transform = "";
      delete el.dataset.lifted;
    }
  };

  return { pin, unpin };
}
