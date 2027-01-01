import { clamp, type Thing } from "../thing";
import { $, face, type Parts } from "./parts";
import { printGrid } from "./printGrid";
import type { Pose } from "./turnPad";

/** Sizes one text block in half cells: as wide as its text needs, or as it was
 *  resized, and never shorter than its text. Returns the size in px. */
export function fit(el: HTMLElement, u: number, most: number, own?: Thing) {
  const h = u / 2, f = face(el), tx = el.querySelector<HTMLElement>(".pp-tx"), up = (v: number) => Math.ceil(v / h) * h;
  el.toggleAttribute("data-sized", !!own);
  f.style.width = f.style.height = f.style.paddingTop = "";
  const w = own?.w ? own.w * h : tx ? Math.min(up(tx.offsetWidth + h - 1), most) : most;
  f.style.width = `${w}px`;
  let need: number;
  if (tx) {
    const t = tx.offsetHeight;
    need = Math.max(u, up(t + 8));
    f.style.paddingTop = `${(need - t) / 2}px`;
  } else need = up(f.offsetHeight - 1);
  const tall = Math.max(need, own?.h ? own.h * h : 0);
  f.style.height = `${tall}px`;
  $(".pp-sel b", f).textContent = `${w} × ${tall}`;
  return [w, tall];
}

type Uses = { keepIn: (el: HTMLElement, x: number, y: number) => [number, number]; turnPad: (now: Pose) => void };

/** Fits the grid to the window, and sizes and places everything from its cell. */
export function createLayout(parts: Parts, { keepIn, turnPad }: Uses) {
  const { mat, desk, ipad, pile, strips, index, print, stripEls, textEls, things } = parts;

  return function layout() {
    const W = mat.clientWidth;
    if (!W) return;
    const small = W < 768, y0 = small ? 7 : 14, foot = small ? 42 : 36, pad = small ? 5 : 14;
    // The site's width sets the iPad: across a phone, upright in the middle of a
    // large phone, upright beside the papers on a laptop, on its side on a wide
    // screen. Its size is counted in cells, so the cell grows with the width and
    // all else follows.
    const mode = W < 480 ? "phone" : W < 768 ? "middle" : W < 1600 ? "beside" : "wide";
    const aim = { phone: 53, middle: clamp(W / 11, 44, 60), beside: 46 + (W - 768) * 0.0095, wide: Math.min(W * 0.034, 66) }[mode];
    const [across, down] = mode === "wide" ? [12, 9] : [9, 12];
    // A whole-pixel, square cell: the size that leaves the least over at the sides.
    const u = [0, 1, -1, 2, -2, 3, -3].map((k) => Math.round(aim) + k).reduce((a, b) => ((W - 2 * pad) % b < (W - 2 * pad) % a ? b : a));
    const n = Math.floor((W - 2 * pad) / u), m = Math.floor((W - n * u) / 2);
    const box = desk.getBoundingClientRect(), boxLeft = box.left - mat.getBoundingClientRect().left, boxRight = boxLeft + box.width;
    const edge = boxLeft + (small ? 20 : 60);
    const col = mode === "phone" ? 0.5 : small ? Math.round(n - across) / 2 + 0.5 : Math.max(1, Math.round((edge - m) / u));
    const left = m + col * u, most = mode === "phone" ? (n - 1) * u : (across - (mode === "wide" ? 2 : 1)) * u;

    desk.style.setProperty("--u", `${u}px`);
    desk.style.setProperty("--body", `${mode === "phone" ? 16 : clamp(Math.round(u * 0.615) / 2, 15, 24)}px`);
    desk.style.paddingTop = `${y0 + u}px`;
    desk.style.paddingLeft = `${left - boxLeft}px`;
    desk.style.height = "";

    // Every line stays on one line unless that would take the text below 16px.
    for (const el of stripEls) el.removeAttribute("data-sized");
    const room = most - u / 2;
    strips.style.setProperty("--room", `${room}px`);
    strips.dataset.one = "";
    strips.style.fontSize = mode === "phone" ? "" : `${(u * (mode === "wide" ? 0.5 : 0.423)).toFixed(2)}px`;
    const size = parseFloat(getComputedStyle(strips).fontSize);
    const widest = Math.max(...stripEls.map((el) => $(".pp-tx", el).offsetWidth));
    let px = widest > room ? Math.floor((size * room * 100) / widest) / 100 : size;
    if (px < 16) {
      delete strips.dataset.one;
      px = 18;
    }
    strips.style.fontSize = `${px}px`;

    // Each block keeps a fixed place in the layout; resizing one never pushes the others.
    for (const el of textEls) {
      const [w, h] = fit(el, u, most), t = things.get(el);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      if (t?.w) fit(el, u, most, t);
    }

    // The iPad: half a cell of canvas around the blocks. 9 by 12 cells is its own shape.
    const bz = small ? 10 : 22, full = mode === "phone";
    const sx = full ? m + u / 4 : left - u / 2, sw = full ? (n - 0.5) * u : across * u, sy = y0 + u / 2;
    const sh = Math.max(full ? 0 : down * u, index.offsetTop + index.offsetHeight + u / 2 - sy);
    Object.assign(ipad.style, { left: `${sx - bz - boxLeft}px`, top: `${sy - bz}px`, width: `${sw + 2 * bz}px`, height: `${sh + 2 * bz}px` });
    ipad.style.setProperty("--ox", `${full ? u / 4 : ((((1.5 - col) % 1) + 1) % 1) * u}px`);
    // A block resized on a larger screen is brought back inside this one.
    for (const el of textEls) {
      const t = things.get(el), k = (v: number) => Math.floor(v / (u / 2) + 0.02);
      if (!t?.w) continue;
      t.w = Math.min(t.w, k(full ? sw - u / 2 : sw));
      if (t.h) t.h = Math.min(t.h, k(sh));
      fit(el, u, most, t);
    }

    // The pile sits in the middle of what is left beside the iPad, or below it on a phone.
    const from = sx + sw + bz, free = Math.min(W, boxRight) - from, column = !small && free < 420;
    const P = small ? Math.min(W - 48, 380) : column ? Math.min(free - 36, sh / 2.28) : Math.min(620, free - 72), ph = P * (column ? 2.28 : 0.92);
    pile.toggleAttribute("data-column", column);
    pile.style.setProperty("--pile", `${P * (column ? 2 : 1)}px`);
    const pileTop = small ? sy + sh + bz + 30 : sy + (sh - ph) / 2;
    Object.assign(pile.style, { width: `${P}px`, height: `${ph}px`, left: `${(small ? (W - P) / 2 : from + (free - P) / 2) - boxLeft}px`, top: `${pileTop}px` });
    turnPad({ side: mode === "wide", x: sx + sw / 2, y: sy + sh / 2, w: sw, h: sh, px: small ? W / 2 : from + free / 2, py: pileTop + ph / 2 });

    const end = small ? pileTop + ph : sy + sh, rows = Math.ceil((end - y0) / u + (small ? 0.9 : 1)), bottom = y0 + rows * u;
    desk.style.height = `${bottom + foot}px`;

    // Papers already moved keep their place on the new grid, and none is left
    // outside a smaller mat.
    for (const [el, t] of things) {
      if (!t.x && !t.y) continue;
      if (parts.cell && parts.cell !== u && textEls.includes(el)) {
        t.x = (t.x / parts.cell) * u;
        t.y = (t.y / parts.cell) * u;
      }
      const L = t.limits();
      t.x = clamp(t.x, L[0], L[1]);
      t.y = clamp(t.y, L[2], L[3]);
    }
    parts.cell = u;
    for (const [el, t] of things) {
      if ("digital" in el.dataset) [t.x, t.y] = keepIn(el, t.x, t.y);
      if (t.x || t.y) t.place();
    }

    printGrid(print, { small, u, n, m, y0, rows, bottom, sx, sy, sw, sh, bz });
  };
}
