import { EASE_TAPE, type Parts, type Tilt } from "./parts";
import { createStacking } from "./stacking";
import { createTilt, TILT } from "./tilt";

/**
 * Hover: TiltedCard's tilt on every paper (not the ID card).
 * The pointer is mapped into the paper's own axes, since every paper is
 * already rotated on the wall. Mouse only, as in TiltedCard; off under
 * reduced motion. Pointing at the ID card where it covers a paper does not
 * tilt it. While hovered the tape peels off; leaving lays it back down.
 */
export function createHover(parts: Parts) {
  const { hero, items, tilts, reduce } = parts;
  const { toTop, leave, settle } = createStacking(parts);
  const { wake, lookAt, takeOff, cancelLift, lifting, stop } = createTilt(parts, { settle });
  const cleanups: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(type, fn);
    cleanups.push(() => el.removeEventListener(type, fn));
  };
  const overCard = () => hero.hasAttribute("data-card");
  const tapeBase = (el: HTMLElement) => `translate(-50%, -46%) rotate(${parseFloat(el.style.getPropertyValue("--tr")) || 0}deg)`;

  const raise = (el: HTMLElement) => {
    el.dataset.held = "";
    takeOff(el);
    toTop(el);
  };
  const lower = (el: HTMLElement) => {
    cancelLift(el);
    delete el.dataset.held;
    leave(el);
  };

  // Per-item hover steps, shared by the pointer and by setHover() (the hero CTA).
  const hovers = new Map<HTMLElement, { enter: () => void; leave: () => void }>();

  items.forEach((el) => {
    const layer = el.querySelector<HTMLElement>(".hw-tilt");
    const tape = el.querySelector<HTMLElement>(".hw-tape");
    if (!layer) return;
    const z = () => ({ x: 0, v: 0, to: 0 });
    const t: Tilt = { layer, rx: z(), ry: z(), s: { x: 1, v: 0, to: 1 }, tx: z(), ty: z(), rz: z(), live: false, peeled: false, tape: null };
    tilts.set(el, t);
    const usable = (e: PointerEvent) => !reduce && e.pointerType === "mouse" && el.hasAttribute("data-pinned");
    const rest = () => {
      if (t.s.to === 1 && t.tx.to === 0 && t.ty.to === 0 && t.rz.to === 0) return;
      [t.rx, t.ry, t.tx, t.ty, t.rz].forEach((p) => (p.to = 0));
      t.s.to = 1;
      wake(t);
    };
    const follow = (e: PointerEvent) => {
      if (!usable(e)) return;
      if (overCard()) return rest();
      const rect = el.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const r = (-(parseFloat(el.style.getPropertyValue("--r")) || 0) * Math.PI) / 180;
      const lx = dx * Math.cos(r) - dy * Math.sin(r);
      const ly = dx * Math.sin(r) + dy * Math.cos(r);
      t.rx.to = (ly / (el.offsetHeight / 2)) * -TILT.amplitude;
      t.ry.to = (lx / (el.offsetWidth / 2)) * TILT.amplitude;
      // Back off the ID card onto the paper: take it off the wall again.
      if (t.s.to === 1 && !lifting(el) && el.hasAttribute("data-held")) lookAt(el);
      wake(t);
    };
    const peel = () => {
      if (t.peeled || !tape) return;
      t.peeled = true;
      const b = tapeBase(el);
      t.tape?.cancel();
      t.tape = tape.animate(
        [
          { transform: b, clipPath: "inset(0 0 0 0)", opacity: 1 },
          { transform: `${b} translateY(-7px) rotate(6deg) scale(1.05)`, clipPath: "inset(0 0 0 55%)", opacity: 1, offset: 0.6 },
          { transform: `${b} translateY(-12px) rotate(9deg) scale(1.06)`, clipPath: "inset(0 0 0 100%)", opacity: 0 },
        ],
        { duration: 190, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "forwards" },
      );
    };
    const relay = () => {
      if (!t.peeled || !tape) return;
      t.peeled = false;
      const b = tapeBase(el);
      t.tape?.cancel();
      t.tape = tape.animate(
        [
          { transform: `${b} translateY(-5px) scale(1.06)`, clipPath: "inset(0 100% 0 0)", opacity: 0 },
          { transform: `${b} scale(1.01)`, clipPath: "inset(0 30% 0 0)", opacity: 1, offset: 0.45 },
          { transform: b, clipPath: "inset(0 0 0 0)", opacity: 1 },
        ],
        // Laid back on once the paper is nearly flat on the wall again.
        { duration: 380, delay: 260, easing: EASE_TAPE, fill: "backwards" },
      );
    };
    on(el, "pointerenter", (e) => {
      if (usable(e)) peel();
    });
    on(el, "pointerenter", (e) => {
      if (usable(e)) raise(el);
      follow(e);
    });
    on(el, "pointermove", follow);
    on(el, "pointerleave", () => {
      lower(el);
      rest();
      relay();
    });
    // Hovered from elsewhere (the hero CTA): lift as if pointed at the lower
    // outer corner, a gentle fixed tilt, with the same peel.
    hovers.set(el, {
      enter: () => {
        if (reduce || !el.hasAttribute("data-pinned")) return;
        peel();
        const outer = el.dataset.slot === "s1" || el.dataset.slot === "s3" ? -1 : 1;
        t.rx.to = -0.35 * TILT.amplitude;
        t.ry.to = outer * 0.4 * TILT.amplitude;
        raise(el);
      },
      leave: () => {
        lower(el);
        rest();
        relay();
      },
    });
  });

  return {
    hovers,
    stop() {
      stop();
      cleanups.forEach((fn) => fn());
      tilts.forEach((t) => t.tape?.cancel());
    },
  };
}
