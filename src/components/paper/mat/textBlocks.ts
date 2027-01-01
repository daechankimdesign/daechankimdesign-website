import { clamp, type Thing } from "../thing";
import { face, type Parts } from "./parts";

/** The text blocks on the iPad: digital while they lie on its screen, paper off it. */
export function createTextBlocks(parts: Parts) {
  const { desk, ipad, textEls, things, reduce } = parts;

  /** How far a block may move left, right, up and down before it leaves the screen. */
  function gaps(el: HTMLElement) {
    const f = face(el), z = ipad.clientLeft, p = el.offsetParent as HTMLElement;
    const [px, py] = p === desk ? [0, 0] : [p.offsetLeft, p.offsetTop];
    const l = ipad.offsetLeft + z - el.offsetLeft - px, t = ipad.offsetTop + z - el.offsetTop - py;
    return [l, l + ipad.clientWidth - f.offsetWidth, t, t + ipad.clientHeight - f.offsetHeight];
  }
  /** A block is digital only while its middle is on the screen. */
  function inScreen(el: HTMLElement, x: number, y: number) {
    const [l, r, t, b] = gaps(el), f = face(el), w = f.offsetWidth / 2, h = f.offsetHeight / 2;
    return x + w > l && x - w < r && y + h > t && y - h < b;
  }
  /** A digital block never crosses the edge of the screen: it stops there, on a
   *  grid line, until its middle is pulled past the edge and it comes off as paper. */
  function keepIn(el: HTMLElement, x: number, y: number): [number, number] {
    if (!("awake" in desk.dataset) || !inScreen(el, x, y)) return [x, y];
    const h = parts.cell / 2, g = gaps(el), lo = (v: number) => Math.ceil(v / h - 0.02) * h, hi = (v: number) => Math.floor(v / h + 0.02) * h;
    return [Math.max(lo(g[0]), Math.min(hi(g[1]), x)), Math.max(lo(g[2]), Math.min(hi(g[3]), y))];
  }
  /** Text blocks always come to rest on a grid line or a half-cell line. */
  function toGrid(t: Thing) {
    const h = parts.cell / 2, from = [t.x, t.y];
    t.x = Math.round(t.x / h) * h;
    t.y = Math.round(t.y / h) * h;
    t.r = 0;
    t.place();
    onScreen(t);
    if (reduce) return;
    const g = gaps(t.el), on = "digital" in t.el.dataset;
    const dx = (on ? clamp(from[0], g[0], Math.max(g[0], g[1])) : from[0]) - t.x, dy = (on ? clamp(from[1], g[2], Math.max(g[2], g[3])) : from[1]) - t.y;
    t.el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], { duration: 160, easing: "cubic-bezier(.2,.9,.3,1)" });
  }

  const timers = new Map<HTMLElement, number>();
  const unschedule = (el: HTMLElement) => {
    window.clearTimeout(timers.get(el));
    timers.delete(el);
  };
  function digital(el: HTMLElement, on: boolean) {
    unschedule(el);
    const t = things.get(el)!;
    t.flat = on;
    if (!on) {
      delete el.dataset.digital;
      if (t.held) t.raise();
      return;
    }
    desk.dataset.awake = "";
    if (!inScreen(el, t.x, t.y)) {
      t.flat = false;
      return;
    }
    el.dataset.digital = "";
    [t.x, t.y] = keepIn(el, t.x, t.y);
    t.settle();
    t.place();
  }
  function onScreen(t: Thing) {
    if (!("awake" in desk.dataset)) return;
    const on = inScreen(t.el, t.x, t.y);
    if (on !== "digital" in t.el.dataset) digital(t.el, on);
  }
  function digitalIn(el: HTMLElement, ms: number) {
    if (!textEls.includes(el) || things.get(el)!.flat) return;
    unschedule(el);
    timers.set(el, window.setTimeout(() => digital(el, true), ms));
  }

  return { inScreen, keepIn, toGrid, digital, onScreen, digitalIn, unschedule, scheduled: (el: HTMLElement) => timers.has(el) };
}
export type TextBlocks = ReturnType<typeof createTextBlocks>;
