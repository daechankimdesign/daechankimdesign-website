/**
 * Our Storage images, resized. Storage serves every file at full size and with
 * no caching, so `mediaUrl` points an image at /api/media instead, which sends
 * it at one of these widths and lets the browser and the CDN keep it.
 *
 * Content still references the plain Storage URL (docs/MEDIA-PIPELINE.md); this
 * rewrites it at render time. Videos and any other URL come back unchanged.
 */

/** Few on purpose, so each file is often already in the CDN. Keep in sync with
 *  `images` in next.config.ts, which cannot import this. */
export const MEDIA_WIDTHS = [480, 750, 1280, 1920, 3840];

/** An image's path under media/, e.g. "about/portrait.png". */
export const MEDIA_PATH = /^(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp|gif|avif)$/i;

export const MEDIA_STORAGE =
  "https://firebasestorage.googleapis.com/v0/b/daechankimdesign-2026.firebasestorage.app/o/media%2F";

/** `still` asks for the first frame of an animated file, which is otherwise
 *  sent as it is. */
export function mediaUrl(src: string, width: number, still = false): string {
  if (!src.startsWith(MEDIA_STORAGE)) return src;
  const [object, query] = src.slice(MEDIA_STORAGE.length).split("?");
  const path = object.replace(/%2F/gi, "/");
  if (!MEDIA_PATH.test(path)) return src;
  // A replaced file gets a new `v`, which must reach the cached URL.
  const v = new URLSearchParams(query).get("v");
  return `/api/media/${path}?w=${width}${still ? "&still=1" : ""}${v ? `&v=${v}` : ""}`;
}
