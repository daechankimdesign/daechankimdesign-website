import { isSwitchingLanguage } from "@/lib/languageSwitch";
import { Thing } from "./thing";
import { createArrival } from "./mat/arrival";
import { createLayout } from "./mat/layout";
import { $, $$, findParts } from "./mat/parts";
import { addResizeHandles } from "./mat/resizeHandles";
import { createTextBlocks } from "./mat/textBlocks";
import { createTurn } from "./mat/turnPad";

/** How the papers lie, in the order of the page: where each was moved or resized to,
 *  and whether it is digital. */
type Lie = Pick<Thing, "x" | "y" | "r" | "w" | "h"> & { z: string; digital: boolean };
type Mess = { lies: Lie[]; cell: number };
// The mat a language switch took down, for the one that replaces it.
let lastMat: Mess | null = null;

/**
 * The cutting mat's controller: prints the grid to fit the window, sizes the
 * iPad and its text blocks from the same cell, plays the text strips' arrival when the
 * page uncovers the mat, and turns the text digital once it lies on the screen.
 * Each part of that is a module in ./mat/. They share one `parts` object.
 * It writes only data attributes and inline styles, never className, so React
 * re-renders cannot clobber it (same rule as hero/wall.ts).
 */
export function createMat(mat: HTMLElement, { reduce }: { reduce: boolean }) {
  const root = document.documentElement;
  const page = document.querySelector<HTMLElement>(".reveal-content")!;
  const off = new AbortController();
  const { signal } = off;
  const parts = findParts(mat, { reduce, signal });
  const { desk, index, stripEls, textEls, things } = parts;
  const before = isSwitchingLanguage() ? lastMat : null;
  if (before) parts.cell = before.cell;

  const blocks = createTextBlocks(parts);
  const { inScreen, keepIn, toGrid, digital, onScreen, unschedule } = blocks;
  const turn = createTurn(parts);
  const layout = createLayout(parts, { keepIn, turnPad: turn.turnPad });

  /* The page uncovers the mat only while the mat fits the window. In a short
     window, or on a phone, it follows the page instead, so nothing is cut off. */
  let height = 0;
  function room() {
    height = mat.offsetHeight;
    const tall = height > window.innerHeight;
    mat.toggleAttribute("data-tall", tall);
    // globals.css takes 2.5rem off this for the other pages' footer, whose top
    // stays under the page. Here all of the mat is uncovered.
    root.style.setProperty("--footer-reveal-h", tall ? "2.5rem" : `calc(${height}px + 2.5rem)`);
  }
  const relay = () => {
    layout();
    room();
  };

  const landed: HTMLElement[] = [];
  for (const [i, el] of $$(".pp-thing", mat).entries()) {
    const text = textEls.includes(el);
    const t: Thing = new Thing(el, {
      area: mat,
      reduce,
      signal,
      scale: el === index ? 1.03 : 1.05,
      ...(text ? { hold: keepIn, snap: toGrid, onmove: () => { if (t.drag) onScreen(t); } } : {}),
    });
    things.set(el, t);
    const lie = before?.lies[i];
    if (!lie) continue;
    Object.assign(t, { x: lie.x, y: lie.y, r: lie.r, w: lie.w, h: lie.h });
    el.style.setProperty("--r", lie.r.toFixed(2));
    el.style.zIndex = lie.z;
    if (lie.digital) landed.push(el);
  }

  addResizeHandles(parts);
  const arrival = createArrival(parts, blocks);

  /* ── Scroll and resize ────────────────────────────────────────────────────── */
  const fine = window.matchMedia("(pointer: fine)");
  // After a language switch the mat was already uncovered this far.
  let caught = false, lastShown = before ? Infinity : 0;
  function onScroll() {
    const shown = window.innerHeight - page.getBoundingClientRect().bottom;
    // Once a third of the mat shows, the page slides the rest of the way off it.
    if (fine.matches && !("tall" in mat.dataset) && !reduce) {
      if (!caught && shown > lastShown && shown >= height * 0.3 && shown < height - 2) {
        caught = true;
        window.scrollTo({ top: root.scrollHeight, behavior: "smooth" });
      }
      if (shown < height * 0.12) caught = false;
    }
    lastShown = shown;
    arrival.arrive(shown, height);
    // Where the mat itself scrolls up to the logo (a phone), the top bar leaves.
    root.toggleAttribute("data-mat-top", page.getBoundingClientRect().bottom < 56);
    // Filters that scroll up to the logo step out of its way.
    for (const el of document.querySelectorAll<HTMLElement>(".pp-filter .pp-types button, .pp-filter .pp-disc"))
      el.toggleAttribute("data-under", el.getBoundingClientRect().top < 48);
  }
  window.addEventListener("scroll", onScroll, { passive: true, signal });
  // An upward gesture cancels the slide, so the reader is never trapped.
  window.addEventListener("wheel", (e) => {
    if (caught && e.deltaY < 0 && lastShown < height - 2) window.scrollTo({ top: window.scrollY });
  }, { passive: true, signal });

  let w = window.innerWidth, frame = 0, late = 0;
  window.addEventListener("resize", () => {
    const wide = window.innerWidth !== w;
    w = window.innerWidth;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(wide ? relay : room);
    window.clearTimeout(late);
    if (wide) late = window.setTimeout(relay, 120);
  }, { signal });

  relay();
  mat.dataset.laid = ""; // paper.css shows it from here
  arrival.setAllOut(landed);
  if (landed.length) {
    // Already digital, so nothing fades from paper again.
    mat.dataset.still = "";
    for (const el of landed) digital(el, true);
    void mat.offsetWidth; // takes the styles in before transitions are back
    delete mat.dataset.still;
  }
  if (reduce) for (const el of textEls) digital(el, true);
  // Text that changes size, as when its font or language arrives, is fitted again.
  const refit = new ResizeObserver(() => {
    relay();
    if (reduce) for (const el of textEls) digital(el, inScreen(el, things.get(el)!.x, things.get(el)!.y));
  });
  refit.observe($("p", index));
  for (const el of stripEls) refit.observe($(".pp-tx", el));
  onScroll();

  return () => {
    if (isSwitchingLanguage())
      lastMat = {
        cell: parts.cell,
        lies: [...things].map(([el, t]) => ({
          x: t.x, y: t.y, r: t.r, w: t.w, h: t.h, z: el.style.zIndex, digital: "digital" in el.dataset,
        })),
      };
    off.abort();
    refit.disconnect();
    cancelAnimationFrame(frame);
    window.clearTimeout(late);
    for (const el of textEls) {
      unschedule(el);
      delete el.dataset.digital;
    }
    arrival.stop();
    turn.stop();
    for (const t of things.values()) t.destroy();
    delete desk.dataset.awake;
    root.style.removeProperty("--footer-reveal-h");
    root.removeAttribute("data-mat-top");
  };
}
