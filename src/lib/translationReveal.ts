import { EASE_OUT } from "@/lib/motion";

/**
 * Brings a finished translation into the page, section by section and word by
 * word, as the reader reaches each one. Text further down stays in English until
 * it scrolls into view.
 *
 * React has already put the translation in the page, and its nodes are never
 * edited here. Each waiting block is hidden by an attribute, with a copy of its
 * English in front of it. When its turn comes the English fades out, and a copy of
 * the translation takes over with every word in its own span. Once the words have
 * settled that copy goes too, and the real block shows in the same place.
 *
 * The words move by opacity and transform alone, so the browser animates them
 * without layout, paint, or script work per frame.
 */

/**
 * Fired on `window` when headings on the page have changed, and on each hand-drawn
 * marker's phrase (`.hl-mark`) once its translation is in place.
 */
export const TRANSLATION_REVEAL_EVENT = "translationreveal";

const textSettled = (el: HTMLElement) => {
  for (const mark of el.querySelectorAll(".hl-mark")) {
    mark.dispatchEvent(new Event(TRANSLATION_REVEAL_EVENT));
  }
};

const LEAVE_MS = 160;
const WORD_MS = 600;
/** The glow behind a word outlasts its arrival a little. */
const GLOW_MS = 1000;
const STAGGER_MS = 40;
/** A long paragraph staggers faster, so it does not hold up the next one. */
const MAX_STAGGER_MS = 1200;
const EASING = `cubic-bezier(${EASE_OUT.join(", ")})`;

// The page's prose. Diagrams and self-playing demos are left out on purpose: they
// rewrite their own text, so they change all at once.
const BLOCKS = [
  "h1",
  "h2",
  "h3",
  "p.text-body",
  ":is(.list-dash, .list-decimal) > li",
  "blockquote:is(.my-6, .text-h1)",
  "figcaption.text-note",
]
  .map((s) => `main ${s}:not(.dg-part, .dg-part *)`)
  .join(", ");

type English = Map<HTMLElement, { text: string; copy: HTMLElement }>;

/** Copies the page's prose. Call it before the translation is in the page. */
export function captureEnglish(): English {
  const english: English = new Map();
  for (const el of document.querySelectorAll<HTMLElement>(BLOCKS)) {
    if (el.querySelector(BLOCKS)) continue; // its inner blocks are listed instead
    const copy = el.cloneNode(true) as HTMLElement;
    // Entrance styles of a block that has not been scrolled to would hide it.
    copy.style.opacity = "";
    copy.style.transform = "";
    copy.lang = "en";
    copy.dataset.translation = "english";
    english.set(el, { text: el.textContent ?? "", copy });
  }
  return english;
}

/** Starts the reveal, and returns a function that ends it with all text shown. */
export function revealTranslation(english: English): () => void {
  const headingsChanged = () =>
    window.dispatchEvent(new Event(TRANSLATION_REVEAL_EVENT));
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const [el, { text }] of english) {
      if (el.isConnected && el.textContent !== text) textSettled(el);
    }
    headingsChanged();
    return () => {};
  }

  // In page order, which is the order they were copied in.
  const waiting = new Map<HTMLElement, HTMLElement>(); // copy -> translated block
  const visible = new Set<Element>();
  for (const [el, { text, copy }] of english) {
    if (!el.isConnected || el.textContent === text) continue;
    copy.id = el.id; // links to this section keep working while it waits
    el.before(copy);
    el.dataset.translation = "waiting";
    waiting.set(copy, el);
  }
  headingsChanged();

  // Blocks whose words are arriving, by the copy on screen.
  const arriving = new Map<Element, () => void>();
  let busy = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const next = () => {
    if (busy) return;
    for (const [copy, el] of waiting) {
      if (visible.has(copy)) return void start(copy, el);
    }
    if (waiting.size === 0 && arriving.size === 0) observer.disconnect();
  };

  const start = async (copy: HTMLElement, el: HTMLElement) => {
    busy = true;
    waiting.delete(copy);
    arriving.set(copy, () => {});
    await copy
      .animate({ opacity: 0 }, { duration: LEAVE_MS, easing: "ease-out", fill: "forwards" })
      .finished.catch(() => {});
    observer.unobserve(copy);
    // Ended while the English was leaving.
    if (!arriving.delete(copy)) return;

    const moving = el.cloneNode(true) as HTMLElement;
    moving.style.opacity = "";
    moving.style.transform = "";
    moving.dataset.translation = "arriving";
    // The marker is drawn once the words are in place.
    for (const mark of moving.querySelectorAll("svg.rough-annotation")) mark.remove();
    copy.replaceWith(moving);
    const words = splitWords(moving);
    if (isHeading(el)) headingsChanged();

    const finish = () => {
      if (!arriving.delete(moving)) return;
      observer.unobserve(moving);
      moving.remove();
      el.dataset.translation = "done";
      textSettled(el);
      if (isHeading(el)) headingsChanged();
    };
    arriving.set(moving, finish);
    observer.observe(moving);

    const stagger = Math.min(STAGGER_MS, MAX_STAGGER_MS / Math.max(words.length, 1));
    const animations = words.flatMap((word, i) => [
      word.animate(
        [
          { opacity: 0, transform: "translateY(0.4em)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        // "both": a word that let go of its transform would cost a layout, each.
        { duration: WORD_MS, delay: i * stagger, easing: EASING, fill: "both" },
      ),
      word.animate(
        { opacity: [0, 1, 0], offset: [0, 0.3, 1] },
        {
          duration: GLOW_MS,
          delay: i * stagger,
          easing: "ease-out",
          pseudoElement: "::before",
        },
      ),
    ]);
    Promise.all(animations.map((a) => a.finished)).then(finish, finish);

    // The next section begins as this one's last words set off, so they overlap.
    timer = setTimeout(() => {
      busy = false;
      next();
    }, words.length * stagger);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visible.add(target);
        else {
          visible.delete(target);
          // Scrolled past while it was arriving: no need to animate it.
          if (!waiting.has(target as HTMLElement)) arriving.get(target)?.();
        }
      }
      next();
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  for (const copy of waiting.keys()) observer.observe(copy);

  return () => {
    observer.disconnect();
    clearTimeout(timer);
    busy = true;
    for (const copy of [...waiting.keys(), ...arriving.keys()]) copy.remove();
    waiting.clear();
    arriving.clear();
    for (const el of english.keys()) delete el.dataset.translation;
  };
}

const isHeading = (el: Element) => /^H\d$/.test(el.tagName);

/**
 * Puts every word of `root` in its own span and returns them. A span moves as one
 * piece, so a word that wraps (Korean breaks inside words) is split at the line
 * break, which keeps every line exactly as the real block sets it.
 */
function splitWords(root: HTMLElement): HTMLElement[] {
  const nodes: { node: Text; pieces: [number, number][] }[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const pieces: [number, number][] = [];
    for (const { index, 0: word } of node.data.matchAll(/\S+/g)) {
      const end = index + word.length;
      let from = index;
      range.setStart(node, index);
      range.setEnd(node, end);
      if (range.getClientRects().length > 1) {
        let line: number | null = null;
        for (let i = index; i < end; i++) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const { top, height } = range.getBoundingClientRect();
          if (line !== null && top > line + height / 2) {
            pieces.push([from, i]);
            from = i;
          }
          line = top;
        }
      }
      pieces.push([from, end]);
    }
    if (pieces.length > 0) nodes.push({ node, pieces });
  }

  // Everything is measured before anything changes, so there is a single layout.
  const words: HTMLElement[] = [];
  for (const { node, pieces } of nodes) {
    const parts: (string | HTMLElement)[] = [];
    let at = 0;
    for (const [from, to] of pieces) {
      const word = document.createElement("span");
      word.className = "translation-word";
      word.dataset.word = word.textContent = node.data.slice(from, to);
      parts.push(node.data.slice(at, from), word);
      words.push(word);
      at = to;
    }
    node.replaceWith(...parts, node.data.slice(at));
  }
  return words;
}
