// Make the 1200x630 picture a link preview shows (Slack, iMessage, LinkedIn).
//
// The board thumbnails cannot be used as they are: some are too heavy, too small,
// see-through or animated for a preview. This crops each one into a JPEG at
//   src/content/share/<slug>.jpg     one per project with a real thumbnail
//   src/content/share/default.jpg    home, About, Work, and anything without a card
//
// Usage:
//   node scripts/make-share-cards.mjs            # every card
//   node scripts/make-share-cards.mjs <slug>     # just one (or "default")
//
// Look at the result, commit it, and import a new card in src/lib/share-cards.ts.
// The crops are committed because the deploy has no image optimizer. `sharp` comes
// with Next.

import { promises as fs } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import sharp from "sharp";

const CONTENT = path.join(process.cwd(), "src", "content");
const OUT = path.join(CONTENT, "share");
const SIZE = { width: 1200, height: 630 };

// The critique photo from the home page's photo wall.
const DEFAULT_IMAGE =
  "https://firebasestorage.googleapis.com/v0/b/daechankimdesign-2026.firebasestorage.app/o/media%2Fhome%2Fhero%2Fcritique.jpg?alt=media";

// Portrait phone recordings: shown whole, since a wide crop would cut the screen off.
const SHOW_WHOLE = new Set(["group-trip-calendar"]);

const only = process.argv[2];

/** The colour just inside the top left corner, to continue the image's own backdrop. */
async function cornerColor(input) {
  const { data } = await sharp(input)
    .extract({ left: 2, top: 2, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { r: data[0], g: data[1], b: data[2] };
}

async function makeCard(name, url, { whole = false, background } = {}) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: ${res.status} for ${url}`);
  const input = Buffer.from(await res.arrayBuffer());
  const bg = background ?? (whole ? await cornerColor(input) : "#fff");
  const card = await sharp(input)
    .resize({ ...SIZE, fit: whole ? "contain" : "cover", background: bg })
    .flatten({ background: bg })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
  await fs.writeFile(path.join(OUT, `${name}.jpg`), card);
  console.log(`${name}.jpg  ${Math.round(card.length / 1000)} KB`);
}

await fs.mkdir(OUT, { recursive: true });
let made = 0;

if (!only || only === "default") {
  await makeCard("default", DEFAULT_IMAGE);
  made++;
}

for (const type of ["projects", "sandbox"]) {
  const dir = path.join(CONTENT, "en", type);
  for (const file of (await fs.readdir(dir)).filter((f) => f.endsWith(".mdx"))) {
    const slug = file.replace(/\.mdx$/, "");
    if (only && only !== slug) continue;
    const { data } = matter(await fs.readFile(path.join(dir, file), "utf8"));
    if (!data.thumbnail || data.thumbnail.includes("placehold.co")) continue;
    // A GIF's first frame can be blank; every GIF has a chosen still beside it.
    await makeCard(slug, data.thumbnail.replace(/\.gif(?=\?|$)/, "-poster.jpg"), {
      whole: data.thumbnailFit === "contain" || SHOW_WHOLE.has(slug),
      background: data.thumbnailBackground,
    });
    made++;
  }
}

if (made === 0) {
  console.error(`No card made: "${only}" is not a project with a real thumbnail.`);
  process.exit(1);
}
