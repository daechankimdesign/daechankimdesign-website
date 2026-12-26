import fs from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { localeNames, type Locale } from "@/i18n/routing";
import { checkTranslation, type Segment } from "@/lib/translate-segments";
import { TRANSLATION_MODEL } from "@/lib/translationProgress";

// When translations fail, check that the model still exists:
// https://ai.google.dev/gemini-api/docs/deprecations

/**
 * How each request is made. A higher thinking level (MEDIUM, HIGH) writes with more
 * care, and takes longer and costs more. Together the requests must stay inside App
 * Hosting's limit of 300 seconds: translate can run twice, style runs once.
 */
const REQUESTS = {
  translate: { thinkingLevel: ThinkingLevel.LOW, timeoutMs: 100_000 },
  style: { thinkingLevel: ThinkingLevel.LOW, timeoutMs: 80_000 },
};
// The first pass, then one more for only the texts that failed their check.
const TRANSLATE_PASSES = 2;

const LOCALE_STYLE: Partial<Record<Locale, string>> = {
  ko: `Write formal, plain Korean that ends sentences in ~습니다. Fragments such as labels and captions stay short noun phrases. Avoid 당신. Write Daechan Kim as 김대찬. Keep GitHub terms such as repo, PR, and commit in English.
Write what a Korean product designer would write, not a word-for-word rendering. Reorder clauses, split a long sentence in two, and drop pronouns such as 저는, 이, and 그 where Korean leaves them out. Do not make an abstract noun the subject of an active verb when a person or a plain statement reads better. Add no idiom that the English does not have.
Use these terms: coding interview notes or threads (qualitative research) is 분류하다 or 태그를 달다, never 코딩; a gap in what people have is 부족한 점, not 격차; a fresh graduate is 갓 졸업한 사회초년생 or 졸업 직후; a financial advisor is 재무 상담사; an AI assistant is 어시스턴트, never 비서; South Korea is 한국; a system flagging an issue is 알리다; a priced option is 비용이 표시된 옵션; a statement closing is 명세서 마감, not 결제일; statement balance is 명세서 잔액; full balance is 전체 잔액; credit utilization is 한도 사용률; a concept is 콘셉트.`,
  es: `Write neutral, plain Spanish. Where a reader is addressed, use tú. Use sentence case in headings. Write months in full. Coding interview notes or threads (qualitative research) is clasificar or etiquetar, never codificar. A credit card balance is saldo, never balance.`,
};

const SYSTEM_INSTRUCTION = `You translate the text of a product designer's portfolio from English.

The input is a JSON array in reading order. Each item has an id, a role (where the text appears: heading, paragraph, caption, alt, label…), a format, and the text. Return one item per input id with its translation.

Rules:
- Translate the meaning plainly. Add nothing, drop nothing, and do not polish claims. Do not use em dashes.
- Keep every number exactly as written, with the same digits and separators. Write a number spelled as a word as a word where that reads naturally.
- Keep the names of companies, products, schools, awards, publications, and people as they are.
- Natural wording must not change the facts. Add no emphasis or judgment the English lacks, such as "key", "clearly", or "much". Keep distinct terms distinct: a statement closing date is not a payment due date, and an advisor is not an assistant.
- A heading or label of a few words stays that short. Translate only what it says, with no added word and no English in parentheses.
- Translate dates, months, countries, and US states into the target language, even inside a list of names (August, South Korea).
- A quotation is a real person's words. Translate it faithfully in a natural spoken tone, and add no quotation marks that the text does not have.
- Use the same term for the same thing throughout.
- Keep [[ ]] markers around the matching words, with any prefix such as [[o: unchanged.
- format "markdown": keep the same bold, italics, links, URLs, inline code, and tags. Write italics as *text*, even where the English has _text_, because a closing _ fails when a letter follows it. Put a closing ** right after a letter, never after punctuation.
- format "plain": no Markdown.
- Each translation is a single line.`;

const STYLE_INSTRUCTION = `You edit a finished translation of a product designer's portfolio so it reads as the designer wrote it.

The input is a JSON array in reading order. Each item has an id, a role, a format, the English, and its translation. Return one item per input id with the edited translation. Follow the style guide below, and learn sentence rhythm and word choice from its samples. Never copy facts or phrases from the samples.

Rules:
- Change wording, sentence endings, and rhythm only. The facts, numbers, names, and the meaning of the English stay as they are. Add no reason, judgment, or detail that the English does not have.
- Return a translation unchanged when it already fits. Headings, labels, captions, and alt texts rarely need a change, and stay as short as they are.
- Each item stays its own text. Do not move content between items.
- Keep every number, link, URL, tag, inline code, [[ ]] marker, bold, and italic of the translation. Put a closing ** right after a letter, never after punctuation.
- Add no quotation marks around a text.
- Each translation is a single line.`;

const RESPONSE_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: { id: { type: "integer" }, translation: { type: "string" } },
    required: ["id", "translation"],
  },
};

type Item = { id: number; translation: string };

/** Sends one request, and calls `onItem` with how many items have come back so far. */
async function request(
  ai: GoogleGenAI,
  { thinkingLevel, timeoutMs }: (typeof REQUESTS)[keyof typeof REQUESTS],
  systemInstruction: string,
  contents: string,
  onItem: (count: number) => void,
): Promise<Map<number, string>> {
  const stream = await ai.models.generateContentStream({
    model: TRANSLATION_MODEL.id,
    contents,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: RESPONSE_SCHEMA,
      thinkingConfig: { thinkingLevel },
      abortSignal: AbortSignal.timeout(timeoutMs),
    },
  });
  let json = "";
  for await (const chunk of stream) {
    json += chunk.text ?? "";
    // The last item may still be arriving, so it does not count yet. A quote
    // inside a translation is escaped, so this only matches the key itself.
    const started = json.match(/"translation"\s*:/g)?.length ?? 0;
    if (started > 1) onItem(started - 1);
  }
  const items = JSON.parse(json || "[]") as Item[];
  return new Map(items.map((o) => [o.id, o.translation?.trim() ?? ""]));
}

/**
 * Translates every segment into `locale`, keyed by its English text, then edits the
 * result into the designer's own style. Throws unless every translation passes
 * `checkTranslation`, so nothing half-done is stored. `onProgress` hears how many
 * texts have come back so far in each step.
 */
export async function translateSegments(
  segments: Segment[],
  locale: Locale,
  onProgress: (step: "translate" | "style" | "check", done: number) => void = () => {},
): Promise<Map<string, string>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");
  const ai = new GoogleGenAI({ apiKey });
  const language = `${localeNames[locale]} (locale "${locale}")`;

  const done = new Map<string, string>();
  let todo = segments.map((segment, id) => ({ id, segment, problem: "" }));

  for (let pass = 0; pass < TRANSLATE_PASSES && todo.length > 0; pass++) {
    const input = todo.map(({ id, segment, problem }) => ({
      id,
      role: segment.role,
      format: segment.format,
      text: segment.text,
      ...(problem ? { fix: problem } : {}),
    }));
    const before = done.size;
    onProgress("translate", before);
    const byId = await request(
      ai,
      REQUESTS.translate,
      `${SYSTEM_INSTRUCTION}\n\n${LOCALE_STYLE[locale] ?? ""}`,
      `Translate into ${language}.${
        pass > 0 ? ' An earlier attempt failed for the reason in "fix".' : ""
      }\n\n${JSON.stringify(input)}`,
      (count) => onProgress("translate", before + count),
    );
    todo = todo.flatMap((item) => {
      const translated = byId.get(item.id) ?? "";
      const problem = checkTranslation(item.segment, translated);
      if (problem) return [{ ...item, problem }];
      done.set(item.segment.text, translated);
      return [];
    });
  }

  if (todo.length > 0) {
    const { segment, problem } = todo[0];
    throw new Error(
      `${todo.length} of ${segments.length} texts failed. First: "${segment.text.slice(0, 80)}": ${problem}`,
    );
  }

  onProgress("style", 0);
  const styled = await applyStyle(ai, segments, done, locale, language, (count) =>
    onProgress("style", count),
  );
  onProgress("check", segments.length);
  for (const [id, segment] of segments.entries()) {
    const text = styled.get(id) ?? "";
    // An edit that breaks a number, a link, or formatting is dropped.
    if (!checkTranslation(segment, text)) done.set(segment.text, text);
  }
  return done;
}

/**
 * Edits the translations to follow `src/content/writing-style/{locale}.md`. The plain
 * translation is already good to publish, so a failure here only leaves it as it is.
 */
async function applyStyle(
  ai: GoogleGenAI,
  segments: Segment[],
  translations: Map<string, string>,
  locale: Locale,
  language: string,
  onItem: (count: number) => void,
): Promise<Map<number, string>> {
  try {
    const guide = await fs.readFile(
      path.join(process.cwd(), "src/content/writing-style", `${locale}.md`),
      "utf8",
    );
    const input = segments.map((segment, id) => ({
      id,
      role: segment.role,
      format: segment.format,
      english: segment.text,
      translation: translations.get(segment.text),
    }));
    return await request(
      ai,
      REQUESTS.style,
      `${STYLE_INSTRUCTION}\n\nWord rules:\n${LOCALE_STYLE[locale] ?? ""}\n\nStyle guide:\n${guide}`,
      `Edit these ${language} texts.\n\n${JSON.stringify(input)}`,
      onItem,
    );
  } catch (err) {
    console.error(`Style step skipped (${locale}):`, err);
    return new Map();
  }
}
