import { clamp } from "../thing";
import type { Parts } from "./parts";
import type { TextBlocks } from "./textBlocks";

type Actor = { el: HTMLElement; x: number; y: number; r: number; ms: number; gap: number; a: Animation | null; waiting: boolean; asleep: boolean };

/**
 * The mat and everything beside the iPad never move. As the mat is uncovered the
 * iPad shifts a little to the left into place. The text papers lie scattered
 * around their places on it, each to its own side and a little askew. One after
 * the other they slide home and straighten, then turn digital. It plays once per
 * uncovering. A paper that has been moved by hand is left where it was put.
 */
export function createArrival(parts: Parts, { digital, digitalIn, scheduled }: TextBlocks) {
  const { mat, desk, ipad, index, stripEls, textEls, things, reduce, signal } = parts;

  // How far off its place (px at 1440 wide), turn (deg), how long it takes, wait before the next.
  const cast: Actor[] = (
    [
      [stripEls[0], -120, -24, -6, 460, 100],
      [stripEls[1], 150, 14, 5, 480, 100],
      [stripEls[2], -84, 50, -4, 460, 100],
      [stripEls[3], 128, 62, 7, 500, 110],
      [index, -26, 52, -3, 480, 0],
    ] as const
  ).map(([el, x, y, r, ms, gap]) => ({ el, x, y, r, ms, gap, a: null, waiting: false, asleep: false }));
  const reach = () => clamp(mat.clientWidth / 1440, 0.5, 1);

  /** The iPad's own small shift; it starts first, so the papers land on it at rest. */
  let slide: Animation | null = null, slideDue = false;
  function setPadOut() {
    slide?.cancel();
    slide = null;
    if (reduce) return;
    slide = ipad.animate([{ translate: `${(56 * reach()).toFixed(1)}px 0px` }, { translate: "0px 0px" }], {
      duration: 600, easing: "cubic-bezier(.22, .8, .3, 1)", fill: "backwards",
    });
    slide.pause();
    slideDue = true;
  }

  function setOut(c: Actor) {
    c.a?.cancel();
    c.a = null;
    if (reduce) return;
    const t = things.get(c.el)!;
    digital(c.el, false);
    c.asleep = true;
    c.waiting = !(t.x || t.y);
    if (!c.waiting) return;
    c.a = c.el.animate([
      { translate: `${(c.x * reach()).toFixed(1)}px ${(c.y * reach()).toFixed(1)}px`, rotate: `${c.r}deg` },
      { translate: "0px 0px", rotate: "0deg" },
    ], { duration: c.ms, easing: "cubic-bezier(.22, .8, .3, 1)", fill: "both" });
    c.a.pause();
  }
  let covered = true;
  let nextAt = 0;
  function arrive(shown: number, height: number) {
    if (reduce) return;
    const tall = "tall" in mat.dataset, now = performance.now();
    if (shown <= 0) {
      if (covered) return;
      covered = true;
      delete desk.dataset.awake;
      setPadOut();
      cast.forEach(setOut);
      return;
    }
    covered = false;
    if (slideDue && (tall ? ipad.getBoundingClientRect().top < window.innerHeight * 0.75 : shown > height * 0.3)) {
      slideDue = false;
      slide?.play();
    }
    const started: [Actor, number][] = [];
    for (const c of cast) {
      if (!(c.a && c.waiting) && !c.asleep) continue;
      // A mat taller than the window scrolls by, so each paper waits to be seen.
      if (tall) {
        const b = c.el.getBoundingClientRect();
        if (b.top + b.height * 0.4 > window.innerHeight - 70) continue;
      } else if (shown < height * 0.8) continue;
      c.asleep = false;
      const a = c.a;
      if (!a || !c.waiting) {
        started.push([c, 0]);
        continue;
      }
      const at = Math.max(now, nextAt);
      nextAt = at + c.gap;
      c.waiting = false;
      started.push([c, at - now + c.ms]);
      a.effect?.updateTiming({ delay: at - now });
      a.play();
      a.finished.then(() => {
        if (c.a !== a) return;
        a.cancel();
        c.a = null;
      }, () => {});
    }
    // Together when the whole mat is in view; one by one where it scrolls past.
    const end = Math.max(0, ...started.map((s) => s[1]));
    for (const [c, own] of started) digitalIn(c.el, tall ? own + 140 : end + 140 + textEls.indexOf(c.el) * 55);
  }
  // Taking hold of a paper on its way keeps it where the hand caught it.
  for (const c of cast)
    c.el.addEventListener("pointerdown", () => {
      if (!c.a) return;
      const s = getComputedStyle(c.el), [x, y = "0"] = s.translate === "none" ? ["0"] : s.translate.split(" "), t = things.get(c.el)!;
      t.x += parseFloat(x);
      t.y += parseFloat(y);
      t.r += parseFloat(s.rotate) || 0;
      c.el.style.setProperty("--r", t.r.toFixed(2));
      t.place();
      c.waiting = false;
      c.a.cancel();
      c.a = null;
      if (!scheduled(c.el)) digitalIn(c.el, 900);
    }, { capture: true, signal });

  return {
    arrive,
    /** Everything back to where it waits before the mat is uncovered, except the
     *  papers that have already landed. */
    setAllOut(landed: HTMLElement[] = []) {
      if (!landed.length) setPadOut();
      for (const c of cast) if (!landed.includes(c.el)) setOut(c);
    },
    stop() {
      for (const c of cast) c.a?.cancel();
      slide?.cancel();
    },
  };
}
