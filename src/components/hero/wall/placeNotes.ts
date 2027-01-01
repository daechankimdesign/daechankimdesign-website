import type { Parts, Slot } from "./parts";

/** `drawing` is the arrow drawing itself in, kept to be cancelled (see Tilt in parts.ts). */
export type Note = { label: HTMLElement; line: SVGPathElement; head: SVGPathElement; drawing: Animation[] };

type Box = { left: number; top: number; right: number; bottom: number };
const area = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const box = (left: number, top: number, w: number, h: number): Box => ({ left, top, right: left + w, bottom: top + h });

// An item's real footprint on the wall after its tilt (it turns about its top
// centre, transform-origin 50% 4%), so a note clears the paper and the arrow
// lands on the paper's actual edge. offset* ignore transforms, so this works
// whether or not the item is pinned yet.
const geometry = (item: HTMLElement) => {
  const x = item.offsetLeft;
  const y = item.offsetTop;
  const w = item.offsetWidth;
  const h = item.offsetHeight;
  const r = ((parseFloat(item.style.getPropertyValue("--r")) || 0) * Math.PI) / 180;
  const ox = x + w / 2;
  const oy = y + h * 0.04;
  const at = (lx: number, ly: number): [number, number] => {
    const dx = x + lx - ox;
    const dy = y + ly - oy;
    return [ox + dx * Math.cos(r) - dy * Math.sin(r), oy + dx * Math.sin(r) + dy * Math.cos(r)];
  };
  const corners = [at(0, 0), at(w, 0), at(0, h), at(w, h)];
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  return { at, x, w, h, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};

/**
 * Writes each note on open wall beside its paper: above it for the top row
 * (open wall under the nav), below it for the bottom row, preferring the
 * paper's OUTER side, away from the card. Each note tries a few spots (outer
 * side, other side, centred; nudged clear of a neighbour) and takes the
 * nearest one that touches no paper, no card, no other note, and stays clear
 * of the nav and the headline. The arrow leaves the note's end that faces its
 * paper, stands off both ends, and hooks into the paper's edge.
 */
export function placeNotes({ root, items }: Parts, arrows: SVGSVGElement, notes: Map<HTMLElement, Note>) {
  const W = root.clientWidth;
  const H = root.clientHeight;
  arrows.setAttribute("width", String(W));
  arrows.setAttribute("height", String(H));
  const desktop = matchMedia("(min-width: 1024px)").matches;
  const cs = getComputedStyle(root);
  const cardH = W * parseFloat(cs.getPropertyValue("--card-h"));
  const cardW = (cardH * 1.6) / 2.25;
  const cardBottom = H * parseFloat(cs.getPropertyValue("--card-top")) + cardH;
  // The card, plus the strap column above it.
  const blockers: (Box & { owner?: HTMLElement })[] = [
    { left: (W - cardW) / 2, right: (W + cardW) / 2, top: -1e4, bottom: cardBottom },
  ];
  items.forEach((it) => blockers.push({ ...geometry(it), owner: it }));
  const minY = 72 - root.offsetTop; // clear of the nav pill
  const maxY = desktop ? H + 80 : H + 8; // desktop: into the hero's bottom padding; mobile: above the headline
  const placed: Box[] = [];

  notes.forEach(({ label, line, head }, item) => {
    const slot = item.dataset.slot as Slot | undefined;
    if (!slot) return;
    const g = geometry(item);
    const F = parseFloat(getComputedStyle(label).fontSize);
    const lw = label.offsetWidth;
    const lh = label.offsetHeight;
    const above = slot === "s1" || slot === "s2";
    const gap = 1.42 * F;
    const baseY = above ? g.top - gap - lh : g.bottom + gap;
    const mid = (g.left + g.right) / 2;
    const left = slot === "s1" || slot === "s3";
    const outerX = left ? g.left + 0.04 * g.w : g.right - lw - 0.04 * g.w;
    const innerX = left ? g.right - lw - 0.04 * g.w : g.left + 0.04 * g.w;
    const xs = slot === "s5" ? [mid + 0.06 * g.w, mid - 0.06 * g.w - lw, mid - lw / 2] : [outerX, innerX, mid - lw / 2];
    const others: Box[] = [...blockers.filter((b) => b.owner !== item), ...placed];
    const hits = (r: Box) => others.reduce((sum, b) => sum + area(r, b), 0);

    let best: { r: Box; score: number } | null = null;
    for (const x0 of xs) {
      let r = box(Math.max(2, Math.min(x0, W + 40 - lw)), baseY, lw, lh);
      // Something in the way: step further from the paper until clear.
      for (let step = 0; step < 3 && hits(r) > 0; step++) {
        const inWay = others.filter((b) => area(r, b) > 0);
        const y = above
          ? Math.min(...inWay.map((b) => b.top)) - 0.5 * gap - lh
          : Math.max(...inWay.map((b) => b.bottom)) + 0.5 * gap;
        r = box(r.left, y, lw, lh);
      }
      const outside = r.top < minY || r.bottom > maxY;
      const score = hits(r) * 100 + (outside ? 1e7 : 0) + Math.abs(r.top - baseY) + Math.abs(r.left - x0) * 0.2;
      if (!best || score < best.score) best = { r, score };
      if (score === 0) break;
    }
    if (!best) return;
    const { r } = best;
    placed.push(r);
    label.style.left = `${r.left}px`;
    label.style.top = `${r.top}px`;
    const inward = mid >= r.left + lw / 2 ? 1 : -1; // the note's end facing its paper
    label.style.textAlign = inward > 0 ? "right" : "left";

    const sx = inward > 0 ? r.right + 0.6 * F : r.left - 0.6 * F;
    const sy = r.top + lh * (above ? 0.72 : 0.28);
    const localX = Math.max(0.2 * g.w, Math.min(0.8 * g.w, sx + inward * 1.0 * F - g.x));
    const [tx, ty] = g.at(localX, above ? -0.6 * F : g.h + 0.6 * F);
    const cx = sx + 0.85 * (tx - sx);
    const cy = sy + 0.15 * (ty - sy);
    line.setAttribute("d", `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`);
    // Arrowhead: two short strokes back along the curve's final direction.
    const ul = Math.hypot(tx - cx, ty - cy) || 1;
    const ux = (tx - cx) / ul;
    const uy = (ty - cy) / ul;
    const hl = 0.42 * F;
    const spread = 0.5;
    const wing = (s: number) => [
      tx - hl * (ux * Math.cos(spread) - s * uy * Math.sin(spread)),
      ty - hl * (uy * Math.cos(spread) + s * ux * Math.sin(spread)),
    ];
    const [w1, w2] = [wing(1), wing(-1)];
    head.setAttribute(
      "d",
      `M${w1[0].toFixed(1)} ${w1[1].toFixed(1)} L${tx.toFixed(1)} ${ty.toFixed(1)} L${w2[0].toFixed(1)} ${w2[1].toFixed(1)}`,
    );
    // About as heavy as the pen strokes in the handwriting itself.
    const stroke = Math.max(1.4, 0.075 * F).toFixed(2);
    line.setAttribute("stroke-width", stroke);
    head.setAttribute("stroke-width", stroke);
  });
}
