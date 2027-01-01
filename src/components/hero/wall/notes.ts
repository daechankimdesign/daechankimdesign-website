import type { Parts } from "./parts";
import { placeNotes, type Note } from "./placeNotes";

/** The handwriting on the wall beside the envelope and the resume, and its arrows. */
export function createNotes(parts: Parts) {
  const { root, letter, resume } = parts;
  const arrows = root.querySelector<SVGSVGElement>("[data-arrows]");
  const notes = new Map<HTMLElement, Note>();
  for (const [item, key] of [
    [letter, "letter"],
    [resume, "resume"],
  ] as const) {
    const label = root.querySelector<HTMLElement>(`[data-note="${key}"]`);
    const line = root.querySelector<SVGPathElement>(`[data-arrow="${key}"]`);
    const head = root.querySelector<SVGPathElement>(`[data-arrow-head="${key}"]`);
    if (item && label && line && head) notes.set(item, { label, line, head, drawing: [] });
  }

  const layoutNotes = () => {
    if (arrows) placeNotes(parts, arrows, notes);
  };

  // The note appears with its paper; then the arrow draws itself in, shaft
  // first, then the head.
  const showNote = (item: HTMLElement, instant = false) => {
    const n = notes.get(item);
    if (!n) return;
    n.label.dataset.on = "";
    if (instant) {
      n.label.style.transition = "none";
      n.line.style.strokeDashoffset = "0";
      n.head.style.strokeDashoffset = "0";
      return;
    }
    n.drawing = [
      n.line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, delay: 120, easing: "cubic-bezier(0.3, 0.6, 0.3, 1)", fill: "forwards" }),
      n.head.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 150, delay: 540, easing: "ease-out", fill: "forwards" }),
    ];
  };
  const hideNote = (item: HTMLElement) => {
    const n = notes.get(item);
    if (!n) return;
    delete n.label.dataset.on;
    n.label.style.transition = "";
    n.drawing.forEach((a) => a.cancel());
    n.drawing = [];
    n.line.style.strokeDashoffset = n.head.style.strokeDashoffset = "1";
  };

  return { layoutNotes, showNote, hideNote };
}
export type Notes = ReturnType<typeof createNotes>;
