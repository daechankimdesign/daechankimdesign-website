"use client";

import { useState, useEffect, useRef } from "react";
import { mediaUrl } from "@/lib/media";
import { useNear } from "@/lib/useNear";
import { MediaImage } from "./MediaImage";
import { useReducedMotion } from "@/lib/useReducedMotion";

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** "contain" fits the whole image in the box instead of cropping to fill. */
  fit?: "cover" | "contain";
  /** The box's colour behind a contained image (its own background). */
  background?: string;
  /** An animated image only: whether it moves. By default, unless the device asks for
   *  reduced motion. */
  playing?: boolean;
};

/**
 * Progressive image (rules §6): a 480px copy loads first, then the image at the
 * size it is shown crossfades in on load. Both come from /api/media. Once a src
 * has loaded this session, later mounts start already-loaded and skip the
 * crossfade.
 *
 * IMAGE-FRAME RULE (project-wide): content images are SQUARE and BORDERLESS by
 * default. This component adds no `rounded-*` and no `border-*`, and callers must
 * not pass them via `className`. Rounded corners / hairline borders are reserved
 * for UI chrome (the SandboxEmbed device bezel, nav pill, modal cards, swatches),
 * never for photo/thumbnail frames. Keep new image frames flat.
 */

// Session cache of srcs whose full-res has finished loading (persists across
// client navigations, so re-entering a route doesn't replay the placeholder).
const loadedSrcs = new Set<string>();

export function ProgressiveImage({
  src,
  alt,
  width,
  height,
  className,
  sizes = "100vw",
  priority,
  fit = "cover",
  background,
  playing,
}: Props) {
  // Start already loaded if this src rendered earlier this session — no crossfade.
  const [loaded, setLoaded] = useState(() => loadedSrcs.has(src));
  const imgRef = useRef<HTMLImageElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const near = useNear(boxRef);
  const reduce = useReducedMotion();

  const markLoaded = () => {
    loadedSrcs.add(src);
    setLoaded(true);
  };

  useEffect(() => {
    // Catch browser-cached images that finished before the load listener attached.
    if (imgRef.current?.complete && imgRef.current.naturalWidth) markLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // GIF and WebP files may be animated, and an animation is heavy: it can't be
  // resized without freezing it. So its first frame shows as a small still, and
  // the animation loads once the box is on screen, then crossfades in over it
  // (the still IS frame 1, so seamless). A static WebP takes the same path.
  // When it is stopped the still is all there is, so it comes at full size.
  const isAnimated = /\.(gif|webp)($|\?)/i.test(src);
  if (isAnimated) {
    const plays = playing ?? !reduce;
    const moving = near && plays;
    return (
      <div
        ref={boxRef}
        className={`relative overflow-hidden bg-surface-panel ${className ?? ""}`}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- one small fixed size; next/image adds no value */}
        <img
          src={mediaUrl(src, plays ? 750 : 1920, true)}
          alt={moving ? "" : alt}
          aria-hidden={moving}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {moving ? (
          <MediaImage
            ref={imgRef}
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            onLoad={markLoaded}
            className={`object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div
      // The backdrop only fills the box while loading: left in place, it shows
      // through a transparent PNG's clear pixels (a phone mockup's corners, a
      // UI export's margins) as a grey box, darker than the panel in dark mode.
      className={`relative overflow-hidden ${loaded || background ? "" : "bg-surface-panel"} ${className ?? ""}`}
      style={{ aspectRatio: `${width} / ${height}`, ...(background ? { background } : {}) }}
    >
      {/* Placeholder: a small copy, loads fast. It fades OUT as the full image
          fades in (a true crossfade), and stays aligned with it (no scale).
          Fading it out is what stops a transparent PNG from revealing a ghost of
          this layer behind the loaded image. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- always the 480px copy; next/image would pick a larger one on a sharp screen */}
      <img
        src={mediaUrl(src, 480)}
        alt=""
        aria-hidden
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className={`absolute inset-0 h-full w-full ${fit === "contain" ? "object-contain" : "object-cover"} transition-opacity duration-700 ${
          loaded ? "opacity-0" : "opacity-100"
        }`}
      />
      {/* Full size: crossfades in */}
      <MediaImage
        ref={imgRef}
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        onLoad={markLoaded}
        className={`${fit === "contain" ? "object-contain" : "object-cover"} transition-opacity duration-700 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
