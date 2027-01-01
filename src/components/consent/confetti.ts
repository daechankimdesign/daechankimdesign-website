import { deskThings, type Inks, type Thing } from "./deskThings";

const PIECES = 110;
const DESK_THINGS = 12;
// As long as the button shows its check (AnalyticsQuestion.tsx).
const COPY_MS = 1300;

type Bit = {
  x: number; y: number; vx: number; vy: number;
  angle: number; spin: number; drag: number; w: number; h: number;
  /** Seconds it floats before it is gone, and how many it has floated. */
  life: number; floated: number;
  sway: number; flip: number; flipSpeed: number;
  kind: "square" | "dot" | "streamer" | "thing";
  color: string; thing?: Thing;
};

const between = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Classic confetti from behind a button, with a few things from a desk. Nothing is
 * thrown down. Near the top of the screen there is no room above, so the pieces fan
 * out to both sides; lower down they fly up. Both then float and fade slowly. They
 * pass over the site menu, so a copy of the button lies on top and closes with it.
 * The colors are the site's own paper (paper.css).
 */
export function burst(from: DOMRect, copy: HTMLElement) {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (!g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  canvas.className = "pp-party consent-confetti";
  copy.classList.add("pp-party", "consent-copy", "text-note");
  // From the right edge, which the button closes toward.
  const right = document.documentElement.clientWidth - from.right;
  Object.assign(copy.style, { top: `${from.top}px`, right: `${right}px` });
  copy.inert = true;
  for (const el of [canvas, copy]) el.ariaHidden = "true";
  document.body.append(canvas, copy);
  void copy.offsetWidth; // its first width is drawn before it closes
  copy.dataset.done = "";
  setTimeout(() => copy.remove(), COPY_MS);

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

  // The middle of the circle the button closes into.
  const ox = from.right - from.height / 2, oy = from.top + from.height / 2;
  const top = from.top < H / 2;
  // Aimed a little toward the middle of the screen.
  const lean = Math.max(-0.55, Math.min(0.55, ((W / 2 - ox) / W) * (W < 500 ? 1.1 : 0.8)));
  let count = 0;
  const launch = (slow: number, fast: number, wide: number) => {
    const side = (count + (count >> 2)) % 2 ? 1 : -1;
    count++;
    const a = -Math.PI / 2 + (top ? side * between(1.2, 1.56) : lean + between(-wide, wide));
    const v = between(top ? Math.max(slow, 600) : slow, fast);
    return {
      x: ox + between(-0.25, 0.25) * from.height, y: oy, vx: Math.cos(a) * v, vy: Math.min(0, Math.sin(a) * v),
      angle: between(0, 6.3), sway: between(0, 6.3), flip: between(0, 6.3), flipSpeed: between(4, 9),
      life: top ? between(2.8, 4.4) : between(2, 3.2), floated: 0,
    };
  };

  const bits: Bit[] = [];
  for (let i = 0; i < PIECES; i++) {
    const kind = i % 10 < 6 ? "square" : i % 10 < 8 ? "dot" : "streamer";
    bits.push({
      ...launch(320, 1250, 0.7), kind, w: kind === "dot" ? between(6, 8) : between(6, 10), h: between(8, 14),
      // Shifted now and then, or each color would fly to one side.
      color: paper[(i + (i >> 3)) % paper.length], spin: between(-4, 4), drag: 1.9,
    });
  }
  const things = deskThings(inks);
  for (let i = 0; i < DESK_THINGS; i++) {
    const thing = things[i % things.length], k = between(0.85, 1.1);
    bits.push({
      ...launch(560, 1050, 0.5), kind: "thing", w: thing.w * k, h: thing.h * k, thing, color: inks.ink,
      spin: between(-2.4, 2.4), drag: 1.6,
    });
  }

  const draw = (b: Bit) => {
    if (b.thing) {
      g.drawImage(b.thing.image, -b.w / 2, -b.h / 2, b.w, b.h);
      return;
    }
    // White paper needs an edge against the page.
    const white = b.color === inks.sheet, alpha = g.globalAlpha;
    g.fillStyle = b.color;
    if (b.kind === "streamer") {
      g.beginPath();
      for (let i = 0; i <= 16; i++) g.lineTo(i * 1.8 - 14.4, Math.sin(i * 0.8 + b.flip) * 3.5);
      g.lineCap = "round";
      if (white) {
        g.globalAlpha = alpha * 0.2;
        g.lineWidth = 4;
        g.strokeStyle = inks.ink;
        g.stroke();
        g.globalAlpha = alpha;
      }
      g.lineWidth = 3;
      g.strokeStyle = b.color;
      g.stroke();
      return;
    }
    g.scale(1, Math.cos(b.flip));
    g.beginPath();
    if (b.kind === "dot") g.arc(0, 0, b.w / 2, 0, 7);
    else g.rect(-b.w / 2, -b.h / 2, b.w, b.h);
    g.fill();
    if (white) {
      g.globalAlpha = alpha * 0.28;
      g.lineWidth = 0.6;
      g.strokeStyle = inks.ink;
      g.stroke();
    }
  };

  let last = performance.now(), age = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.032, Math.max(0, (now - last) / 1000));
    last = now;
    age += dt;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const grown = Math.min(1, 0.25 + age * 5);
    let flying = false;
    for (const b of bits) {
      if (b.floated >= b.life) continue;
      // Paper stops climbing fast, then floats down much more slowly than it rose.
      const slowed = Math.exp(-b.drag * dt), falling = b.vy > 0;
      b.vx *= slowed;
      b.vy = b.vy * slowed + (top ? 120 : falling ? 150 : 800) * dt;
      b.x += b.vx * dt + (b.thing ? 0 : Math.sin(age * 3 + b.sway) * 0.6);
      b.y += b.vy * dt;
      b.angle += b.spin * dt * (falling ? 0.6 : 1);
      b.flip += b.flipSpeed * dt;
      if (top || falling) b.floated += dt;
      // Below, it is gone before it comes back down to the button.
      const left = Math.min((b.life - b.floated) / 1.2, !top && falling ? (oy - b.y) / 60 : 1);
      if (left <= 0) {
        b.floated = b.life;
        continue;
      }
      flying = true;
      g.save();
      g.globalAlpha = Math.min(1, left);
      g.translate(b.x, b.y);
      g.rotate(b.angle);
      g.scale(grown, grown);
      draw(b);
      g.restore();
    }
    if (flying) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}
