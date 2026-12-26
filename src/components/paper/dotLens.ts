const CELL = 24; // the sheet's dot grid, see .pp-sheet::before
const PINNED = 96; // dots this near the last row settle, to meet the CSS ones
const TILE = 4; // px around one dot

/** The effect's strength, tuned by eye. */
const LENS = {
  reach: 260, // how far the lens is felt, in px
  push: 0.04, // how far dots move apart; 0 keeps them in place
  swell: 0.8, // how much larger a dot is under the cursor; 0 keeps its size
  ink: 0.25, // how much it darkens; 1 is all the way to the ink color
  follow: 8, // how closely the lens follows the cursor
};

/**
 * A lens under the cursor: the dots around it move apart, grow, and take on ink.
 * It draws a frame only while something moves. Colors are read from the canvas's
 * CSS (`color` at rest, `outline-color` under the cursor), so they follow the theme.
 */
export function createDotLens(canvas: HTMLCanvasElement, end: HTMLElement) {
  const sheet = canvas.parentElement!;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const off = new AbortController();
  const { signal } = off;
  const cursor = { x: 0, y: 0, on: false };
  const lens = { x: 0, y: 0, vx: 0, vy: 0, on: 0 };
  let width = 0, height = 0, dpr = 1, frame = 0, last = 0;
  let rest: HTMLCanvasElement, ink: HTMLCanvasElement;

  /** One dot, with the same soft edge as the CSS gradient. Larger than needed, so it can grow. */
  function dot(color: string, scale: number) {
    const c = document.createElement("canvas");
    c.width = c.height = Math.round(TILE * scale);
    const g = c.getContext("2d")!, mid = c.width / 2;
    const fill = g.createRadialGradient(mid, mid, 0.8 * scale, mid, mid, 1.25 * scale);
    fill.addColorStop(0, "#000");
    fill.addColorStop(1, "transparent");
    g.fillStyle = fill;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function paint() {
    const css = getComputedStyle(canvas);
    rest = dot(css.color, dpr);
    ink = dot(css.outlineColor, dpr * 2);
    draw();
  }

  function measure() {
    dpr = window.devicePixelRatio || 1;
    width = sheet.clientWidth;
    height = Math.floor(end.offsetTop / CELL) * CELL;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    sheet.style.setProperty("--lens-h", `${height}px`);
    sheet.dataset.lens = "";
    paint();
  }

  function draw() {
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, width, height);
    const at = (img: HTMLCanvasElement, x: number, y: number, size: number) => ctx!.drawImage(img, x - size / 2, y - size / 2, size, size);
    for (let y = CELL / 2; y < height; y += CELL) {
      const held = Math.min(1, (height - CELL / 2 - y) / PINNED);
      for (let x = ((width / 2) % CELL) - CELL; x < width + CELL; x += CELL) {
        const dx = x - lens.x, dy = y - lens.y, d = (dx * dx + dy * dy) / (LENS.reach * LENS.reach);
        const near = d < 1 ? (1 - d) ** 3 * lens.on * held : 0;
        if (near < 0.004) {
          at(rest, x, y, TILE);
          continue;
        }
        const px = x + dx * LENS.push * near, py = y + dy * LENS.push * near, size = TILE * (1 + LENS.swell * near);
        ctx!.globalAlpha = 1 - near * LENS.ink;
        at(rest, px, py, size);
        ctx!.globalAlpha = near * LENS.ink;
        at(ink, px, py, size);
        ctx!.globalAlpha = 1;
      }
    }
  }

  function step(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const box = canvas.getBoundingClientRect(), x = cursor.x - box.left, y = cursor.y - box.top;
    const over = cursor.on && x >= 0 && x <= width && y >= 0 && y <= height;
    if (over && lens.on < 0.01) Object.assign(lens, { x, y, vx: 0, vy: 0 });
    if (over) {
      // A critically damped spring, stable at any frame rate.
      const pull = LENS.follow * LENS.follow * dt, k = 1 / (1 + 2 * LENS.follow * dt + pull * dt);
      lens.vx = (lens.vx + pull * (x - lens.x)) * k;
      lens.vy = (lens.vy + pull * (y - lens.y)) * k;
      lens.x += lens.vx * dt;
      lens.y += lens.vy * dt;
    }
    const goal = over ? 1 : 0;
    lens.on += (goal - lens.on) * (1 - Math.exp(-dt / (over ? 0.18 : 0.3)));
    const settled = Math.abs(goal - lens.on) < 0.004 && (!over || Math.hypot(x - lens.x, y - lens.y) < 0.1);
    if (settled) lens.on = goal;
    draw();
    if (!settled) frame = requestAnimationFrame(step);
  }
  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    Object.assign(cursor, { x: e.clientX, y: e.clientY, on: true });
    if (lens.on || e.clientY < canvas.getBoundingClientRect().bottom) wake();
  }, { passive: true, signal });
  // The page moves under a cursor that rests.
  window.addEventListener("scroll", () => { if (lens.on) wake(); }, { passive: true, signal });
  document.documentElement.addEventListener("pointerleave", () => {
    cursor.on = false;
    if (lens.on) wake();
  }, { signal });

  const size = new ResizeObserver(measure);
  size.observe(sheet);
  size.observe(end.previousElementSibling!);
  window.addEventListener("resize", measure, { signal }); // zoom, or another screen
  const theme = new MutationObserver(paint);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint, { signal });

  return () => {
    off.abort();
    size.disconnect();
    theme.disconnect();
    cancelAnimationFrame(frame);
    canvas.width = canvas.height = 0;
    delete sheet.dataset.lens;
    sheet.style.removeProperty("--lens-h");
  };
}
