// Runs after `npm install` and before `npm run build`. Keeps the page in place when only the language changes.
//
// Next gives every route segment a React key made from its value, so going from
// /ko/about to /es/about would throw away the whole page under [locale] and build it
// again: the 3D card, videos, demos, and images included. This gives [locale] one
// fixed key, the way Next itself treats a change of search params. The text still
// comes from the other language's prebuilt page; React updates only what differs.
//
// If a Next upgrade moves the line, this warns and the site still works, but a
// language switch rebuilds the page again. Then find `activeStateKey` in Next's
// layout-router.js and update LINE below.
import { readFileSync, writeFileSync } from "node:fs";

const FILES = ["dist/client/components", "dist/esm/client/components"].map(
  (dir) => new URL(`../node_modules/next/${dir}/layout-router.js`, import.meta.url),
);
const LINE = /const activeStateKey = (.+?\(activeSegment, true\))/;
const MARK = 'activeSegment[0] === "locale"';

for (const file of FILES) {
  try {
    const source = readFileSync(file, "utf8");
    if (source.includes(MARK)) continue;
    if (!LINE.test(source)) throw new Error("the line to change was not found");
    writeFileSync(
      file,
      source.replace(
        LINE,
        `const activeStateKey = Array.isArray(activeSegment) && ${MARK} ? "locale" : $1`,
      ),
    );
  } catch (err) {
    console.warn(`patch-next: ${file.pathname} not patched: ${err.message}`);
  }
}
