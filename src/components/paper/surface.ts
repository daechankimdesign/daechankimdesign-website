import { seeded } from "../hero/seeded";

/**
 * Paper tooth and the mat's pebble are the same thing: a small height field lit
 * from the top left. Each is painted once, into a tile, so scrolling costs
 * nothing and no image file is needed (docs/MEDIA-PIPELINE.md).
 */
function paint(size: number, grain: [cell: number, amp: number][], depth: number, fibres: number, seed: number) {
  const rnd = seeded(seed);
  const h = new Float32Array(size * size);
  for (const [cell, amp] of grain) {
    const n = Math.max(2, Math.round(size / cell));
    const g = Float32Array.from({ length: n * n }, rnd);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x / size) * n, v = (y / size) * n, i = u | 0, j = v | 0, s = u - i, t = v - j;
        const a = s * s * (3 - 2 * s), b = t * t * (3 - 2 * t), I = (i + 1) % n, J = (j + 1) % n;
        h[y * size + x] += amp * ((g[j * n + i] * (1 - a) + g[j * n + I] * a) * (1 - b) + (g[J * n + i] * (1 - a) + g[J * n + I] * a) * b);
      }
  }
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const im = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const l = h[y * size + x] - h[((y + size - 1) % size) * size + ((x + size - 1) % size)];
      const i = (y * size + x) * 4, lit = l > 0;
      im.data[i] = lit ? 255 : 15;
      im.data[i + 1] = lit ? 255 : 23;
      im.data[i + 2] = lit ? 255 : 42;
      im.data[i + 3] = Math.min(255, Math.abs(l) * depth * (lit ? 1.5 : 1));
    }
  ctx.putImageData(im, 0, 0);
  ctx.lineWidth = 1;
  for (let i = 0; i < fibres; i++) {
    const x = 20 + rnd() * (size - 40), y = 20 + rnd() * (size - 40), a = rnd() * 6.3, l = 6 + rnd() * 12;
    ctx.strokeStyle = `rgba(71,85,105,${0.04 + rnd() * 0.05})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l + rnd() * 8 - 4, y + Math.sin(a) * l + rnd() * 8 - 4, x + Math.cos(a + 0.5) * l * 1.7, y + Math.sin(a + 0.5) * l * 1.7);
    ctx.stroke();
  }
  return canvas;
}

let done = false;

/** Paints both tiles when the browser is idle and publishes them as --pp-tooth
 *  and --pp-pebble. Runs once per visit; paper is plain until then. */
export function paintSurfaces() {
  if (done) return;
  done = true;
  const publish = (name: string, canvas: HTMLCanvasElement | null) =>
    canvas?.toBlob((b) => b && document.documentElement.style.setProperty(name, `url(${URL.createObjectURL(b)})`));
  const idle = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600));
  idle(() => publish("--pp-tooth", paint(640, [[1.6, 0.7], [4, 0.45]], 12, 9, 91)));
  idle(() => publish("--pp-pebble", paint(512, [[2, 1], [4.5, 0.7]], 40, 0, 17)));
}
