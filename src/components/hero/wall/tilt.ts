import type { Parts, Spring } from "./parts";

// TiltedCard's behaviour (exaggerated amplitude), same spring.
// Hover = taking a paper off the wall to look at it: a gentle hand-held tilt
// toward the pointer (amplitude, degrees), a little closer (scale), and turned
// most of the way upright (STRAIGHTEN of its wall angle undone). One spring
// drives it all, so the lift, turn, slide, and tilt move as one motion.
export const TILT = { amplitude: 8, scale: 1.12, stiffness: 230, damping: 42, mass: 2 };
const STRAIGHTEN = 0.8;
// The tape comes off first; the paper leaves the wall this long after (ms).
const LIFT_AFTER = 60;

/** Moves the papers: one loop drives every paper's springs until all are at rest.
 *  `settle` is called once a paper lies flat on the wall again. */
export function createTilt({ root, tilts }: Parts, { settle }: { settle: (el: HTMLElement) => void }) {
  let raf = 0;
  let last = 0;
  const stepSpring = (p: Spring, h: number) => {
    p.v += ((-TILT.stiffness * (p.x - p.to) - TILT.damping * p.v) / TILT.mass) * h;
    p.x += p.v * h;
  };
  const settled = (p: Spring, eps: number) => Math.abs(p.x - p.to) < eps && Math.abs(p.v) < eps;
  const frame = (now: number) => {
    const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60);
    last = now;
    let running = false;
    tilts.forEach((t, el) => {
      if (!t.live) return;
      for (let i = 0; i < 4; i++) [t.rx, t.ry, t.s, t.tx, t.ty, t.rz].forEach((p) => stepSpring(p, dt / 4));
      const atRest = t.s.to === 1 && t.rx.to === 0 && t.ry.to === 0 && t.tx.to === 0 && t.ty.to === 0 && t.rz.to === 0;
      if (atRest && settled(t.rx, 0.01) && settled(t.ry, 0.01) && settled(t.s, 0.0005) && settled(t.tx, 0.1) && settled(t.ty, 0.1) && settled(t.rz, 0.01)) {
        t.live = false;
        t.layer.style.transform = "";
        delete el.dataset.lifted;
        // Back flat on the wall: only now does it drop to its own layer.
        settle(el);
        return;
      }
      running = true;
      // In the paper's own (rotated) frame: slide, turn upright, tilt, grow.
      t.layer.style.transform = `translate(${t.tx.x.toFixed(2)}px, ${t.ty.x.toFixed(2)}px) rotate(${t.rz.x.toFixed(3)}deg) rotateX(${t.rx.x.toFixed(3)}deg) rotateY(${t.ry.x.toFixed(3)}deg) scale(${t.s.x.toFixed(4)})`;
    });
    raf = running ? requestAnimationFrame(frame) : 0;
  };
  const wake = (t: { live: boolean }) => {
    t.live = true;
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  // Taken off the wall, a paper also moves a little away from where the ID card
  // hangs (the card always stays in front, in its own layer over the wall), so
  // it comes out from under the card to be looked at. Measured from the card's
  // resting place: centred, its top at --card-top × the wall's height and
  // --card-h × the wall's width tall. Set on the paper's spring, in its own
  // rotated frame, with the turn upright.
  const AWAY = 0.045; // the move, as a share of the wall's width
  const lookAt = (el: HTMLElement) => {
    const t = tilts.get(el);
    if (!t) return;
    const cs = getComputedStyle(root);
    const W = root.clientWidth;
    const H = root.clientHeight;
    const cardH = W * (parseFloat(cs.getPropertyValue("--card-h")) || 0.56);
    const dx = el.offsetLeft + el.offsetWidth / 2 - W / 2;
    const dy = el.offsetTop + el.offsetHeight / 2 - (H * (parseFloat(cs.getPropertyValue("--card-top")) || 0.1) + cardH / 2);
    const len = Math.hypot(dx, dy) || 1;
    const sx = (dx / len) * AWAY * W;
    const sy = (dy / len) * AWAY * W;
    const deg = parseFloat(el.style.getPropertyValue("--r")) || 0;
    const a = (deg * Math.PI) / 180;
    t.tx.to = sx * Math.cos(a) + sy * Math.sin(a);
    t.ty.to = -sx * Math.sin(a) + sy * Math.cos(a);
    t.rz.to = -deg * STRAIGHTEN;
    t.s.to = TILT.scale;
    el.dataset.lifted = "";
    wake(t);
  };
  // The tape peels first; the paper leaves the wall a beat later.
  const lifts = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
  const takeOff = (el: HTMLElement) => {
    clearTimeout(lifts.get(el));
    lifts.set(el, setTimeout(() => {
      lifts.delete(el);
      lookAt(el);
    }, LIFT_AFTER));
  };
  /** Let go of before it left the wall. */
  const cancelLift = (el: HTMLElement) => {
    clearTimeout(lifts.get(el));
    lifts.delete(el);
  };

  return { wake, lookAt, takeOff, cancelLift, lifting: (el: HTMLElement) => lifts.has(el), stop: () => cancelAnimationFrame(raf) };
}
