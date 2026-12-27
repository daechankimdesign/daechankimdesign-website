"use client";

import { mediaUrl } from "./media";

/** Every next/image goes through here (`loaderFile` in next.config.ts). */
export default function mediaLoader({ src, width }: { src: string; width: number }) {
  return mediaUrl(src, width);
}
