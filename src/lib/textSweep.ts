/**
 * How the words change on a language switch, from the top of the screen down. In each
 * place the old words are gone before the new ones start to appear. The new page has replaced the old one by then, so
 * the old words are copies, laid where they were. Text that reads the same in both
 * languages, and everything that is not text, stays still. The navs fit their pills to
 * the new words at once, so there the old ones have no copies.
 */

/** How long one text takes to go and to come, and the sweep from the top of the screen
 *  to the bottom (ms). */
const OUT_MS = 90;
const IN_MS = 120;
const SWEEP_MS = 200;
/** How far a marker or a tall letter reaches outside its text's box (px). */
const REACH = 8;

const LAYER = "data-old-words";
/** A link whose arrow goes with its words. */
const LINKS = ".link-button, .pp-link";
const MEDIA = "img, canvas, video, iframe";
/** What a copy would otherwise lose with the elements around it. */
const INHERITED = [
  "color", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing",
  "text-align", "text-transform", "white-space", "word-break", "overflow-wrap",
];

/** And what the parts of a link would: its words and arrow sit side by side. */
const LAID_OUT = ["display", "align-items", "gap", "width", "height", "text-decoration", "border-bottom"];

type Words = { el: HTMLElement; text: string; box: DOMRect };
type OldWords = { text: string; box: DOMRect; copy: HTMLElement | null };
let old: OldWords[] = [];

/** The element that lays a text out: the nearest one around it that is not inline. */
function blockOf(text: Node) {
  let el = text.parentElement;
  while (el && /^(inline|contents)$/.test(getComputedStyle(el).display)) el = el.parentElement;
  return el?.closest<HTMLElement>(LINKS) ?? el;
}

/** Every text on screen, by the block it is in. */
function findWords(): Words[] {
  const words = new Map<HTMLElement, Words | null>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.nodeValue?.trim() || node.parentElement?.closest(`script, style, noscript, [${LAYER}]`)) continue;
    const el = blockOf(node);
    if (!el || words.has(el)) continue;
    const box = el.getBoundingClientRect();
    const seen =
      box.bottom > 0 && box.top < window.innerHeight && box.width > 1 && box.height > 1 &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.querySelector(MEDIA);
    words.set(el, seen ? { el, text: el.textContent ?? "", box } : null);
  }
  // A block inside another one fades with it.
  return [...words.values()].filter((w): w is Words => {
    for (let p = w?.el.parentElement; p; p = p.parentElement) if (words.get(p)) return false;
    return w !== null;
  });
}

const inNav = (el: HTMLElement) => !el.closest("#content, footer");

/** Words that only fade in: the navs', and turned ones (the handwriting). */
function hasNoCopy(el: HTMLElement) {
  if (inNav(el)) return true;
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const { transform, rotate } = getComputedStyle(n);
    if (rotate !== "none" && parseFloat(rotate)) return true;
    if (transform !== "none" && Math.abs(new DOMMatrix(transform).b) > 0.001) return true;
  }
  return false;
}

function copyOf({ el, box }: Words) {
  const copy = el.cloneNode(true) as HTMLElement;
  for (const n of [copy, ...copy.querySelectorAll("[id]")]) n.removeAttribute("id");
  const style = getComputedStyle(el);
  for (const name of INHERITED) copy.style.setProperty(name, style.getPropertyValue(name));
  if (el.matches(LINKS)) {
    const parts = [el, ...el.querySelectorAll<HTMLElement>("*")];
    [copy, ...copy.querySelectorAll<HTMLElement>("*")].forEach((part, i) => {
      const was = getComputedStyle(parts[i]);
      for (const name of LAID_OUT) part.style.setProperty(name, was.getPropertyValue(name));
    });
  }
  Object.assign(copy.style, {
    position: "absolute", margin: "0", boxSizing: "border-box", transform: "none", translate: "none",
    isolation: "isolate", // keeps the marker behind the words
    width: `${box.width}px`, height: `${box.height}px`, maxWidth: "none", transition: "none",
  });
  // The marker is placed from an element further out, which the copy has left.
  const marks = el.querySelectorAll(".rough-annotation");
  copy.querySelectorAll<SVGElement>(".rough-annotation").forEach((mark, i) => {
    const at = marks[i].getBoundingClientRect();
    mark.style.left = `${at.left - box.left}px`;
    mark.style.top = `${at.top - box.top}px`;
  });
  return copy;
}

const delayAt = (top: number) => Math.min(1, Math.max(0, top / window.innerHeight)) * SWEEP_MS;

/** Just before the old page goes. */
export function keepOldWords() {
  document.querySelectorAll(`[${LAYER}]`).forEach((layer) => layer.remove());
  old = [];
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  old = findWords().map((w) => ({
    text: w.text,
    box: w.box,
    copy: hasNoCopy(w.el) ? null : copyOf(w),
  }));
}

/** Once the new page is laid out and scrolled to its place, before it is drawn. */
export function sweepWords() {
  const before = old;
  old = [];
  if (!before.length) return;

  const now = findWords();
  const same = (a: { text: string; box: DOMRect }, b: { text: string; box: DOMRect }) =>
    a.text === b.text && Math.abs(a.box.top - b.box.top) < 2 && Math.abs(a.box.left - b.box.left) < 2;

  const leaving = before.filter((o) => o.copy && !now.some((w) => same(o, w)));
  const touches = (a: DOMRect, b: DOMRect) =>
    a.left < b.right + REACH && b.left < a.right + REACH && a.top < b.bottom + REACH && b.top < a.bottom + REACH;
  const coming = now.filter((w) => !before.some((o) => same(o, w))).sort((a, b) => a.box.top - b.box.top);
  let delay = 0;
  const fadeIn = (el: HTMLElement, wait: number) =>
    el.animate([{ opacity: 0 }, {}], { duration: IN_MS, delay: wait, easing: "ease-out", fill: "backwards" });
  for (const { el, box } of coming) {
    // With no old words to show, a nav that waited its turn would stand empty.
    if (inNav(el)) {
      fadeIn(el, 0);
      continue;
    }
    const under = leaving.filter((o) => touches(o.box, box)).map((o) => delayAt(o.box.top) + OUT_MS);
    delay = Math.max(delay, delayAt(box.top), ...under); // never ahead of the new words above
    fadeIn(el, delay);
  }

  // In the page, so the old words scroll with it and stay under the navs.
  const layer = document.createElement("div");
  layer.setAttribute(LAYER, "");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText = "position:absolute;z-index:5;top:0;left:0;width:0;height:0;pointer-events:none";
  document.getElementById("content")?.append(layer);
  const at = layer.getBoundingClientRect();
  for (const { copy, box } of leaving) {
    if (!copy) continue;
    copy.style.left = `${box.left - at.left}px`;
    copy.style.top = `${box.top - at.top}px`;
    layer.append(copy);
    copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OUT_MS, delay: delayAt(box.top), easing: "ease-in", fill: "both" });
  }
  setTimeout(() => layer.remove(), SWEEP_MS + OUT_MS + 50);
}
