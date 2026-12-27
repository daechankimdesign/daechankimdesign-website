import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMdx from "remark-mdx";
import { getFrontmatter } from "next-mdx-remote-client/utils";

/**
 * Finds the readable text in an MDX document and swaps translations in, by
 * position. Everything else (layout, components, links, media, frontmatter) is
 * never sent to the model, so a translation cannot change it.
 *
 * Pure and dependency-light (no React, no Next), so it runs in plain Node; see
 * scripts/test-translation-segments.mts.
 */

/**
 * Component props and object keys whose string values are shown or read aloud.
 * A NEW text prop must be added here, or it stays in English. The test script
 * lists every string prop in the content that is in neither set.
 */
export const TEXT_KEYS: ReadonlySet<string> = new Set([
  "action", "alt", "answer", "basedOn", "by", "caption", "dropped",
  "hypothesis", "kind", "label", "loop", "meta", "method", "name", "note",
  "paragraphs", "question", "quote", "scope", "sub", "summary", "text",
  "theme", "title", "value",
]);
/** String props that are never text for a reader. */
export const NON_TEXT_KEYS: ReadonlySet<string> = new Set([
  "apr", "background", "color", "connector", "focus", "from", "href",
  "poster", "sources", "src", "tone", "type",
]);
const TEXT_FRONTMATTER = ["title", "summary"] as const;

export type Segment = {
  /** The English text. Also the key a stored translation is matched by. */
  text: string;
  /** "markdown" keeps inline syntax; "plain" is a component or frontmatter value. */
  format: "markdown" | "plain";
  /** Where the text sits, e.g. "heading" or "caption". Context for the model. */
  role: string;
};
type Slot = Segment & {
  start: number;
  end: number;
  encode: (translated: string) => string;
};

/** The parts of an mdast/estree node this file reads. */
type Node = {
  type: string;
  name?: unknown;
  value?: unknown;
  url?: string;
  start?: number;
  end?: number;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: Node[];
  attributes?: Node[];
  data?: { estree?: unknown };
  [key: string]: unknown;
};

const parser = unified().use(remarkParse).use(remarkMdx);
const parse = (mdx: string) => parser.parse(mdx) as unknown as Node;
const offsets = (n: Node): [number, number] => [
  n.position?.start.offset ?? 0,
  n.position?.end.offset ?? 0,
];

/** Skips values with nothing to translate: numbers, URLs, emails, handles. */
const isText = (s: string) =>
  /\p{L}{2}/u.test(s) && !/^(?:\S+@\S+|@\S+|https?:\S+|#[0-9a-f]+)$/i.test(s.trim());

const encodeAttribute = (s: string) =>
  `"${s.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`;

function findSlots(source: string): Slot[] {
  const slots: Slot[] = [];
  const fence = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(source)?.[0] ?? "";

  const { frontmatter } = getFrontmatter<Record<string, unknown>>(source);
  for (const key of TEXT_FRONTMATTER) {
    const line = new RegExp(`^${key}:[ \\t]*(\\S.*)$`, "m").exec(fence);
    const text = frontmatter[key];
    if (!line || typeof text !== "string" || !isText(text)) continue;
    const end = line.index + line[0].length;
    slots.push({
      text, format: "plain", role: key,
      start: end - line[1].length, end, encode: JSON.stringify,
    });
  }

  const body = source.slice(fence.length);
  const add = (slot: Slot) => {
    if (!isText(slot.text)) return;
    slots.push({
      ...slot, start: slot.start + fence.length, end: slot.end + fence.length,
    });
  };

  // String literals inside a {…} prop, labelled by the nearest object key.
  const walkExpression = (value: unknown, key: string) => {
    if (Array.isArray(value)) return value.forEach((v) => walkExpression(v, key));
    if (!value || typeof value !== "object") return;
    const n = value as Node;
    if (n.type === "Literal") {
      if (typeof n.value === "string" && TEXT_KEYS.has(key)) {
        add({
          text: n.value, format: "plain", role: key,
          start: n.start!, end: n.end!, encode: JSON.stringify,
        });
      }
      return;
    }
    if (n.type === "Property") {
      const k = n.key as Node;
      return walkExpression(n.value, String(k.name ?? k.value));
    }
    for (const [k, child] of Object.entries(n)) {
      if (k !== "comments" && k !== "loc" && k !== "range") walkExpression(child, key);
    }
  };

  const walk = (n: Node) => {
    if ((n.type === "paragraph" || n.type === "heading") && n.children?.length) {
      const start = offsets(n.children[0])[0];
      const end = offsets(n.children[n.children.length - 1])[1];
      // One line per block: a wrapped line can carry a "> " that is not text.
      const text = body.slice(start, end).replace(/\s*\n[ \t>]*/g, " ");
      add({ text, format: "markdown", role: n.type, start, end, encode: (s) => s });
      return;
    }
    for (const attr of n.attributes ?? []) {
      if (attr.type !== "mdxJsxAttribute") continue;
      const name = String(attr.name);
      if (typeof attr.value === "string") {
        if (!TEXT_KEYS.has(name)) continue;
        const [start, end] = offsets(attr);
        const quote = start + body.slice(start, end).search(/["']/);
        add({
          text: attr.value, format: "plain", role: name,
          start: quote, end, encode: encodeAttribute,
        });
      } else if (attr.value) {
        walkExpression((attr.value as Node).data?.estree, name);
      }
    }
    n.children?.forEach(walk);
  };
  walk(parse(body));
  return slots;
}

/** The distinct texts to translate, in reading order. */
export function extractSegments(source: string): Segment[] {
  const seen = new Map<string, Segment>();
  for (const { text, format, role } of findSlots(source)) {
    if (!seen.has(text)) seen.set(text, { text, format, role });
  }
  return [...seen.values()];
}

/**
 * The document's opening: whole blocks from the top, up to the block end nearest to
 * `share` of the readable text. Never ends on a heading, and never holds everything.
 */
export function takeOpening(source: string, share: number): string {
  const fence = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(source)?.[0] ?? "";
  const slots = findSlots(source).filter((s) => s.start >= fence.length);
  const lengthTo = (at: number) =>
    slots.reduce((sum, s) => (s.end <= at ? sum + s.text.length : sum), 0);
  const target = lengthTo(source.length) * share;
  const ends = (parse(source.slice(fence.length)).children ?? [])
    .slice(0, -1)
    .filter((block) => block.type !== "heading")
    .map((block) => fence.length + offsets(block)[1]);
  const distance = (at: number) => Math.abs(lengthTo(at) - target);
  const cut = ends.reduce((a, b) => (distance(b) < distance(a) ? b : a), ends[0] ?? fence.length);
  return source.slice(0, cut);
}

/**
 * The document with every known translation in place. Text without one stays in
 * English and is counted in `missing`.
 */
export function applyTranslations(
  source: string,
  translations: ReadonlyMap<string, string>,
): { mdx: string; applied: number; missing: number } {
  let mdx = "";
  let at = 0;
  let applied = 0;
  let missing = 0;
  for (const slot of findSlots(source).sort((a, b) => a.start - b.start)) {
    const translated = translations.get(slot.text);
    if (translated === undefined) {
      missing++;
      continue;
    }
    mdx += source.slice(at, slot.start) + slot.encode(translated);
    at = slot.end;
    applied++;
  }
  return { mdx: mdx + source.slice(at), applied, missing };
}

/** Inline structure a translation must keep: emphasis, links, code, tags. */
function structure(markdown: string): string {
  const root = parse(markdown);
  const found: string[] = [];
  const visit = (n: Node) => {
    if (n.type === "inlineCode") found.push(`code:${n.value}`);
    else if (n.type.startsWith("mdx")) {
      const attrs = (n.attributes ?? []).map((a) => [a.name, a.value]);
      found.push(`${n.type}:${n.name ?? n.value}:${JSON.stringify(attrs)}`);
    } else if (n.type !== "text") found.push(`${n.type}:${n.url ?? ""}`);
    n.children?.forEach(visit);
  };
  root.children?.forEach(visit);
  return found.sort().join("\n");
}

const numbers = (s: string): string[] => s.match(/\d+(?:[.,]\d+)*/g) ?? [];
const markers = (s: string) => (s.match(/\[\[(?:[a-z]:)?|\]\]/g) ?? []).sort().join();

// The page draws its own quotation marks, so a wrapped translation doubles them.
const QUOTED = /^["“«「][^"“”«»「」]*["”»」]$/;

/** Why a translation cannot be used, or null when it is safe to store. */
export function checkTranslation(
  segment: Pick<Segment, "text" | "format">,
  translated: string,
): string | null {
  if (!translated.trim()) return "The translation is empty.";
  if (/[\r\n]/.test(translated)) return "Keep the text on one line.";
  if (QUOTED.test(translated.trim()) && !QUOTED.test(segment.text.trim())) {
    return "Do not wrap the text in quotation marks.";
  }
  if (markers(segment.text) !== markers(translated)) {
    return "Keep every [[ ]] marker, including its prefix.";
  }
  const left = numbers(translated);
  for (const n of numbers(segment.text)) {
    const i = left.indexOf(n);
    if (i < 0) return `The number ${n} is missing or changed.`;
    left.splice(i, 1);
  }
  if (segment.format === "markdown") {
    try {
      if (structure(segment.text) !== structure(translated)) {
        return "Keep the same bold, italic, links, code, and tags. A closing ** must not sit between punctuation and a letter.";
      }
    } catch {
      return "The text is not valid MDX.";
    }
  }
  return null;
}
