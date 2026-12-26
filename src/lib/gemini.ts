import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { localeNames, type Locale } from "@/i18n/routing";
import { checkTranslation, type Segment } from "@/lib/translate-segments";

// Pinned (not a floating alias) for reproducible output. Check
// https://ai.google.dev/gemini-api/docs/deprecations when translations fail.
const MODEL = "gemini-3.8-flash";
const TIMEOUT_MS = 110_000;
// The first pass, then one more for only the texts that failed their check.
// Two passes stay inside App Hosting's request limit.
const PASSES = 2;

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

const RESPONSE_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: { id: { type: "integer" }, translation: { type: "string" } },
    required: ["id", "translation"],
  },
};

/**
 * Translates every segment into `locale`, keyed by its English text. Throws
 * unless all of them pass `checkTranslation`, so nothing half-done is stored.
 */
export async function translateSegments(
  segments: Segment[],
  locale: Locale,
): Promise<Map<string, string>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");
  const ai = new GoogleGenAI({ apiKey });

  const done = new Map<string, string>();
  let todo = segments.map((segment, id) => ({ id, segment, problem: "" }));

  for (let pass = 0; pass < PASSES && todo.length > 0; pass++) {
    const input = todo.map(({ id, segment, problem }) => ({
      id,
      role: segment.role,
      format: segment.format,
      text: segment.text,
      ...(problem ? { fix: problem } : {}),
    }));
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: `Translate into ${localeNames[locale]} (locale "${locale}").${
        pass > 0 ? ' An earlier attempt failed for the reason in "fix".' : ""
      }\n\n${JSON.stringify(input)}`,
      config: {
        systemInstruction: `${SYSTEM_INSTRUCTION}\n\n${LOCALE_STYLE[locale] ?? ""}`,
        responseMimeType: "application/json",
        responseJsonSchema: RESPONSE_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });

    const output = JSON.parse(res.text ?? "[]") as {
      id: number;
      translation: string;
    }[];
    const byId = new Map(output.map((o) => [o.id, o.translation]));
    todo = todo.flatMap((item) => {
      const translated = byId.get(item.id)?.trim() ?? "";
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
  return done;
}
