import { MEDIA_PATH, MEDIA_STORAGE, MEDIA_WIDTHS } from "@/lib/media";

/**
 * Our Storage images, resized to WebP and cacheable. App Hosting switches the
 * Next image optimizer off, and Storage sends every file at full size with
 * `max-age=0`, so without this a phone downloads the original again each visit.
 *
 * Storage stays the source of truth: this only reads media/** images, at the
 * widths in lib/media.ts, so it is not an open proxy. Not cached forever: the
 * upload script can overwrite a file, and the new one shows after about a week
 * (or at once, with a new `?v=` in the content).
 */

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

const CACHE = "public, max-age=604800, stale-while-revalidate=31536000";

// One transform at a time. A page asks for many at once, and running them side
// by side doubled the memory on an instance that has 512 MB.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job);
  queue = run.catch(() => {});
  return run;
}

/** The resized image, or null when the original is the better file to send. */
async function resize(original: Buffer, width: number, still: boolean): Promise<Buffer | null> {
  const { default: sharp } = await import("sharp");
  sharp.concurrency(1);
  sharp.cache(false);
  const { pages = 1, width: full = 0, height = 0 } = await sharp(original).metadata();
  // An animation is never re-encoded: it would take seconds.
  if (pages > 1 && !still) return null;
  // Already the right size and light, like the small interface crops: encoding
  // again would dull their coloured text to save a few KB.
  if (pages === 1 && full <= width && original.length < 60_000) return null;
  const scale = Math.min(1, width / full);
  const small = await sharp(original)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .keepIccProfile()
    // smartSubsample keeps the edges of coloured interface text clean. It holds
    // the whole result in memory (about 12 MB a megapixel), so the few very
    // large ones, where a pixel of colour is far smaller, go without.
    .webp({ quality: 80, effort: 2, smartSubsample: full * height * scale * scale <= 4_500_000 })
    .toBuffer();
  return pages > 1 || small.length < original.length ? small : null;
}

const refuse = (status: number, text: string) =>
  new Response(text, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  const query = new URL(request.url).searchParams;
  const width = Number(query.get("w"));
  const still = query.get("still");
  if (
    !MEDIA_PATH.test(path) ||
    !MEDIA_WIDTHS.includes(width) ||
    (still !== null && still !== "1") ||
    !/^\d{0,9}$/.test(query.get("v") ?? "")
  ) {
    return refuse(404, "Not found.");
  }

  let original: Buffer;
  try {
    // no-store: Next would keep the originals in the instance's memory.
    const upstream = await fetch(`${MEDIA_STORAGE}${encodeURIComponent(path)}?alt=media`, { cache: "no-store" });
    if (!upstream.ok) return refuse(502, "Image is unavailable.");
    original = Buffer.from(await upstream.arrayBuffer());
  } catch {
    return refuse(502, "Image is unavailable.");
  }

  const send = (body: Buffer, type: string, cache: string) =>
    new Response(new Uint8Array(body), { headers: { "Content-Type": type, "Cache-Control": cache } });
  const originalType = TYPES[path.split(".").pop()!.toLowerCase()];
  try {
    const small = await inTurn(() => resize(original, width, still === "1"));
    return small ? send(small, "image/webp", CACHE) : send(original, originalType, CACHE);
  } catch (error) {
    // The page still gets its image, just a heavy one, and soon tries again.
    console.error("[media] could not resize", path, error);
    return send(original, originalType, "public, max-age=60");
  }
}
