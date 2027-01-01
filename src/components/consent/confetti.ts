import { deskThings, type Inks, type Thing } from "./deskThings";

// The small burst is the unit: this many pieces of paper. The big one has 1.5 times
// the paper and the height, and half as many things from a desk.
const PIECES = 28;
const GRAVITY = 900;

type Bit = {
  x: number; y: number; vx: number; vy: number;
  angle: number; spin: number; drag: number; w: number; h: number;
  color?: string; flip: number; flipSpeed: number; sway: number;
  thing?: Thing;
};

const between = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Throws paper out of a button, over the page and behind the top bar. It flies up from
 * the lower half of the screen and down from the upper half. The colors are the
 * site's own paper (paper.css).
 */
export function burst(from: DOMRect, big: boolean) {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (!g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  canvas.className = "pp-confetti consent-confetti";
  canvas.ariaHidden = "true";
  document.body.append(canvas);

  const css = getComputedStyle(canvas);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const inks: Inks = {
    yellow: token("--yellow"), blue: token("--blue"), sheet: token("--sheet"), ink: token("--sheet-ink"),
  };
  const paper = [inks.yellow, inks.blue, token("--mat"), inks.sheet];

  const W = innerWidth, H = innerHeight;
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;

  const ox = from.left + from.width / 2, down = from.top < H / 2;
  const oy = down ? from.bottom : from.top;
  // Aimed a little toward the middle of the screen, since the button is in the corner.
  const lean = Math.max(-0.55, Math.min(0.55, ((W / 2 - ox) / W) * (W < 500 ? 1.1 : 0.8)));
  const lift = (big ? Math.sqrt(1.5) : 1) * (down ? 0.6 : 1);
  const launch = (slow: number, fast: number, wide: number) => {
    const a = (down ? 1 : -1) * (Math.PI / 2 - lean * (down ? 1.6 : 1) + between(-wide, wide));
    const v = between(slow, fast) * lift;
    return {
      x: ox + between(-20, 20), y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      angle: between(0, 6.3), flip: between(0, 6.3), flipSpeed: between(6, 13), sway: between(0, 6.3),
    };
  };

  const bits: Bit[] = [];
  for (let i = 0; i < PIECES * (big ? 1.5 : 1); i++) {
    bits.push({
      ...launch(380, 860, 0.6), w: between(6, 10), h: between(8, 14),
      color: paper[i % paper.length], spin: between(-5, 5), drag: 1.9,
    });
  }
  const things = big ? deskThings(inks) : [];
  for (let i = 0; big && i < PIECES / 2; i++) {
    const thing = things[i % things.length], k = between(0.85, 1.1);
    bits.push({
      ...launch(520, 860, 0.5), w: thing.w * k, h: thing.h * k, thing, spin: between(-3.2, 3.2), drag: 1.1,
    });
  }

  let last = performance.now(), age = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.032, Math.max(0, (now - last) / 1000));
    last = now;
    age += dt;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    let falling = false;
    for (const b of bits) {
      const slowed = Math.exp(-b.drag * dt);
      b.vx *= slowed;
      b.vy = b.vy * slowed + GRAVITY * dt;
      b.x += b.vx * dt + (b.thing ? 0 : Math.sin(age * 4 + b.sway) * 0.5);
      b.y += b.vy * dt;
      b.angle += b.spin * dt;
      if (b.y > H + 70) continue;
      falling = true;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.angle);
      if (b.thing) {
        g.drawImage(b.thing.image, -b.w / 2, -b.h / 2, b.w, b.h);
      } else {
        g.scale(1, Math.cos((b.flip += b.flipSpeed * dt)));
        g.fillStyle = b.color!;
        g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        if (b.color === inks.sheet) {
          // White paper needs an edge against the page.
          g.globalAlpha = 0.28;
          g.lineWidth = 0.6;
          g.strokeStyle = inks.ink;
          g.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
        }
      }
      g.restore();
    }
    if (falling) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}
