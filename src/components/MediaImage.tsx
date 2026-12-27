"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useRef, useState, type ComponentProps, type RefObject } from "react";
import { mediaUrl } from "@/lib/media";

/**
 * True once the image has failed to load. A listener, not `onError`: an image in
 * the server's HTML can fail before React is listening, and next/image makes up
 * for that by requesting every image again.
 */
function useFailed(ref: RefObject<HTMLImageElement | null>) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    const fail = () => setFailed(true);
    if (img.complete && img.currentSrc && !img.naturalWidth) fail();
    img.addEventListener("error", fail);
    return () => img.removeEventListener("error", fail);
  }, [ref]);
  return failed;
}

/**
 * next/image, but if /api/media fails it loads the original file from Storage,
 * once, so a broken resize never leaves a hole in the page.
 */
export function MediaImage({ alt, ref, ...rest }: ComponentProps<typeof Image>) {
  const own = useRef<HTMLImageElement>(null);
  useImperativeHandle(ref, () => own.current!, []);
  const failed = useFailed(own);
  return <Image ref={own} {...rest} alt={alt} unoptimized={failed} />;
}

/**
 * The same for a plain <img> at one width, where next/image does not fit: a
 * layer placed in board pixels, a crop, an image wider than its box.
 */
export function MediaImg({
  src,
  mediaWidth,
  still = false,
  ...rest
}: Omit<ComponentProps<"img">, "src" | "ref"> & {
  src?: string;
  mediaWidth: number;
  /** Only the first frame of an animated file. */
  still?: boolean;
}) {
  const own = useRef<HTMLImageElement>(null);
  const failed = useFailed(own);
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- see above; callers pass alt
    <img ref={own} {...rest} src={src && !failed ? mediaUrl(src, mediaWidth, still) : src} />
  );
}
