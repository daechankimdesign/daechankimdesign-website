"use client";

import { useRef, type CSSProperties } from "react";
import { mediaUrl } from "@/lib/media";
import { useNear } from "@/lib/useNear";

/**
 * A silent looping video that asks for nothing until it is needed: the poster
 * one screen away, the video itself within `margin`. The browser then plays it
 * and pauses it off screen, as it does for any autoplaying video.
 */
export function LazyVideo({
  src,
  poster,
  margin = "100% 0px",
  label,
  className,
  style,
}: {
  src: string;
  poster?: string;
  /** How far from the viewport the video starts to load. */
  margin?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const posterNear = useNear(ref, "100% 0px");
  const near = useNear(ref, margin);
  return (
    <video
      ref={ref}
      src={near ? src : undefined}
      // `still`: a tile's poster can be its animated thumbnail.
      poster={poster && posterNear ? mediaUrl(poster, 1280, true) : undefined}
      autoPlay
      loop
      muted
      playsInline
      aria-label={label}
      className={className}
      style={style}
    />
  );
}
