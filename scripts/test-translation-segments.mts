// Checks the translation text swap against every real content file.
// Run: node --experimental-strip-types scripts/test-translation-segments.mts
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  NON_TEXT_KEYS,
  TEXT_KEYS,
  applyTranslations,
  checkTranslation,
  extractSegments,
} from "../src/lib/translate-segments.ts";

const ROOT = new URL("../src/content/en/", import.meta.url);
const files = readdirSync(ROOT, { recursive: true, encoding: "utf8" }).filter(
  (f) => f.endsWith(".mdx"),
);
assert.ok(files.length > 0);

for (const file of files) {
  const source = readFileSync(new URL(file, ROOT), "utf8");
  const segments = extractSegments(source);
  assert.ok(segments.length > 0, `${file}: no text found`);

  // Nothing translated: the file comes back byte for byte.
  const none = applyTranslations(source, new Map());
  assert.equal(none.mdx, source, file);
  assert.equal(none.applied, 0);

  // Every text is safe to keep as is, and a swapped text is found again exactly,
  // including quotes, ampersands, and backslashes.
  const mark = (s: string) => `${s} 한글 "é" & \\ 끝`;
  const map = new Map(segments.map((s) => [s.text, mark(s.text)]));
  for (const s of segments) {
    assert.equal(checkTranslation(s, s.text), null, `${file}: ${s.text}`);
  }
  const all = applyTranslations(source, map);
  assert.equal(all.missing, 0, file);
  const plain = (doc: string) =>
    extractSegments(doc).filter((s) => s.format === "plain").map((s) => s.text);
  assert.deepEqual(plain(all.mdx), plain(source).map(mark), file);

  // URLs are untouched.
  const urls = (s: string) => s.match(/https?:[^\s"')\]]+/g);
  assert.deepEqual(urls(all.mdx), urls(source), file);

  // A new prop must be classified, or its text would silently stay English.
  for (const [, key] of source.replace(/^---[\s\S]*?\n---/, "").matchAll(/\b([A-Za-z]+)\s*[=:]\s*"[^"]*"/g)) {
    assert.ok(
      TEXT_KEYS.has(key) || NON_TEXT_KEYS.has(key),
      `${file}: add "${key}" to TEXT_KEYS or NON_TEXT_KEYS`,
    );
  }
  console.log(`  ok - ${file} (${segments.length} texts)`);
}

const md = (text: string) => ({ text, format: "markdown" as const });
const bad: [string, string][] = [
  ["Pay **$400** in 2 months.", "2개월 동안 **$500**를 냅니다."],
  ["Pay **now**.", "지금 냅니다."],
  ["See [the site](https://a.com).", "[사이트](https://b.com)를 봅니다."],
  ["Clear in [[g:10 months]].", "[[10개월]] 만에 끝납니다."],
  ["Plain text.", "텍스트 {"],
  ["Plain text.", "<Widget /> 텍스트"],
  ["Plain text.", ""],
];
for (const [text, out] of bad) {
  assert.ok(checkTranslation(md(text), out), `should be rejected: ${out}`);
}
assert.equal(checkTranslation(md("Pay **$400** now."), "지금 **$400**를 냅니다."), null);
console.log(`  ok - ${bad.length} broken translations rejected`);
