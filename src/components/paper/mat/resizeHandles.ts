import { clamp } from "../thing";
import { fit } from "./layout";
import { $$, face, type Parts } from "./parts";

/** The corner handles resize a digital block, one half cell at a time. */
export function addResizeHandles(parts: Parts) {
  const { screen, textEls, things, signal } = parts;
  for (const el of textEls)
    $$(".pp-sel i", el).forEach((grip, k) => {
      const left = k % 2 === 0, up = k < 2, t = things.get(el)!, f = face(el);
      let d: { x: number; y: number; tx: number; ty: number; w: number; h: number; own?: number; least: number; most: number; high: number } | null = null;
      grip.addEventListener("pointerdown", (e) => {
        if (e.button || !("digital" in el.dataset)) return;
        e.stopPropagation();
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        const h = parts.cell / 2, r = f.getBoundingClientRect(), g = screen.getBoundingClientRect(), w = f.offsetWidth;
        // No narrower than the longest word or link, never past the edge of the screen.
        f.style.whiteSpace = "normal";
        f.style.width = "min-content";
        const least = Math.ceil(f.offsetWidth / h);
        f.style.whiteSpace = "";
        f.style.width = `${w}px`;
        d = {
          x: e.clientX, y: e.clientY, tx: t.x, ty: t.y, w: w / h, h: f.offsetHeight / h, own: t.h, least,
          most: Math.floor(0.02 + (left ? r.right - g.left : g.right - r.left) / h),
          high: Math.floor(0.02 + (up ? r.bottom - g.top : g.bottom - r.top) / h),
        };
        t.lift();
      }, { signal });
      grip.addEventListener("pointermove", (e) => {
        if (!d) return;
        e.stopPropagation();
        const h = parts.cell / 2, mx = Math.round((e.clientX - d.x) / h), my = Math.round((e.clientY - d.y) / h);
        t.w = clamp(d.w + (left ? -mx : mx), d.least, Math.max(d.least, d.most));
        t.h = my ? clamp(d.h + (up ? -my : my), 1, d.high) : d.own; // height follows the text until it is dragged
        let [w, tall] = fit(el, parts.cell, 0, t);
        while (tall > d.high * h + 1 && t.w < d.most) {
          t.w++; // text that would run off the bottom
          [w, tall] = fit(el, parts.cell, 0, t);
        }
        t.x = left ? d.tx + d.w * h - w : d.tx;
        t.y = up ? d.ty + d.h * h - tall : d.ty;
        t.place();
      }, { signal });
      const done = (e: PointerEvent) => {
        if (!d) return;
        d = null;
        e.stopPropagation();
        if (e.pointerType !== "mouse" || !el.matches(":hover")) t.lay();
      };
      grip.addEventListener("pointerup", done, { signal });
      grip.addEventListener("pointercancel", done, { signal });
    });
}
