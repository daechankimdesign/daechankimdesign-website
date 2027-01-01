import type { Parts } from "./parts";

export type Pose = { side: boolean; x: number; y: number; w: number; h: number; px: number; py: number };

export function createTurn({ ipad, pile, textEls, reduce }: Parts) {
  let pose: Pose | null = null;
  let turning: Animation | null = null;
  /** When the width turns the iPad on its side, or upright again, it is seen
   *  turning: it starts as it last lay, pulls in a little to clear the mat's edge,
   *  and settles. Its text waits and comes back once the screen is level. */
  function turnPad(now: Pose) {
    const was = pose;
    pose = now;
    if (!was || was.side === now.side || reduce) return;
    const ms = 640, to = now.side ? -90 : 90;
    // Caught halfway through a turn, it goes back from the angle it had reached.
    let from = to;
    if (turning?.playState === "running") {
      const q = new DOMMatrix(getComputedStyle(ipad).transform);
      from = to + (Math.atan2(q.b, q.a) * 180) / Math.PI;
    }
    turning?.cancel();
    const size = Math.max(was.w, was.h) / Math.max(now.w, now.h);
    const at = (k: number, z: number) =>
      `translate(${((was.x - now.x) * k).toFixed(1)}px, ${((was.y - now.y) * k).toFixed(1)}px) rotate(${(from * k).toFixed(2)}deg) scale(${z.toFixed(3)})`;
    turning = ipad.animate(
      [
        { transform: at(1, size), easing: "cubic-bezier(.5, 0, .75, .6)" },
        { transform: at(0.5, 0.84), easing: "cubic-bezier(.25, .4, .3, 1)" },
        { transform: at(0, 1) },
      ],
      ms,
    );
    for (const el of textEls)
      if ("digital" in el.dataset) el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.72 }, { opacity: 1 }], { duration: ms + 160 });
    pile.animate([{ translate: `${(was.px - now.px).toFixed(1)}px ${(was.py - now.py).toFixed(1)}px` }, { translate: "0px 0px" }], {
      duration: ms,
      easing: "cubic-bezier(.45, 0, .2, 1)",
    });
  }

  return { turnPad, stop: () => turning?.cancel() };
}
