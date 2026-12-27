"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Static first-frame facade for an ANIMATED src (gif/webp): a lightweight
      still shown immediately while the heavy animation downloads, then the
      animation crossfades in over it. Ignored for non-animated srcs. */
  poster?: string;
  /** "contain" fits the whole image in the box instead of cropping to fill. */
  fit?: "cover" | "contain";
  /** The box's colour behind a contained image (its own background). */
  background?: string;
};

/**
 * Progressive image (rules §6): a 480px low-res copy loads first (blurred),
 * then the full-resolution asset crossfades in on load. Both layers use
 * next/image so each is optimized at its own width. Once a src has loaded this
 * session, later mounts start already-loaded and skip the blur-up + crossfade.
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
  poster,
  fit = "cover",
  background,
}: Props) {
  // Start already loaded if this src rendered earlier this session — no blur-up.
  const [loaded, setLoaded] = useState(() => loadedSrcs.has(src));
  // Hide the facade poster if it fails to load (e.g. no poster exists for a gif).
  const [posterOk, setPosterOk] = useState(true);
  const imgRef = useRef<HTMLImageElement>(null);
  const stillRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  // Reduced motion: the first frame, drawn over the hidden animation.
  const drawStill = () => {
    const img = imgRef.current;
    const still = stillRef.current;
    if (!still || !img?.complete || !img.naturalWidth) return;
    still.width = img.naturalWidth;
    still.height = img.naturalHeight;
    still.getContext("2d")?.drawImage(img, 0, 0);
  };

  const markLoaded = () => {
    loadedSrcs.add(src);
    setLoaded(true);
    if (reduce) drawStill();
  };

  useEffect(() => {
    // Catch browser-cached images that finished before the load listener attached.
    if (imgRef.current?.complete) markLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The setting is read after the first render, and can change at any time.
  useEffect(() => {
    if (reduce) drawStill();
  }, [reduce]);

  // Animated formats (GIF, animated WebP) bypass the optimizer (which would
  // freeze them to one frame) and skip the duplicate blur layer (no point
  // downloading a multi-frame asset twice). All project WebPs are animated.
  const isAnimated = /\.(gif|webp)($|\?)/i.test(src);
  if (isAnimated) {
    const hasFacade = !!poster && posterOk;
    return (
      <div
        // Reduced motion hides the animation in CSS, so it never shows a second frame.
        className={`relative overflow-hidden bg-surface-panel motion-reduce:[&>img:not([aria-hidden])]:opacity-0 ${className ?? ""}`}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <canvas
          ref={stillRef}
          aria-hidden
          className="absolute inset-0 hidden h-full w-full object-cover motion-reduce:block"
        />
        {/* Facade: a lightweight static first-frame poster shown immediately,
            bridging the gap while the heavy animation downloads. The animation
            crossfades in over it on load — the poster IS frame 1, so seamless. */}
        {hasFacade ? (
          // eslint-disable-next-line @next/next/no-img-element -- static facade; next/image adds no value and its optimizer is off on deploy
          <img
            src={poster}
            alt=""
            aria-hidden
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            onError={() => setPosterOk(false)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
        <Image
          ref={imgRef}
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          onLoad={markLoaded}
          className={`object-cover transition-opacity duration-500 ${
            hasFacade ? (loaded ? "opacity-100" : "opacity-0") : "opacity-100"
          }`}
        />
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
      {/* Low-res placeholder — small + blurred, loads fast. It fades OUT as the
          full image fades in (a true crossfade), and stays aligned with it (no
          scale). Fading it out is what stops a transparent PNG from revealing a
          ghost of this layer behind the loaded image. */}
      <Image
        src={src}
        alt=""
        aria-hidden
        fill
        sizes="480px"
        quality={45}
        priority={priority}
        className={`${fit === "contain" ? "object-contain" : "object-cover"} transition-opacity duration-700 ${
          loaded ? "opacity-0" : "opacity-100"
        }`}
        // Minimal, tight blur (inline so it always applies).
        style={{ filter: "blur(1px)" }}
      />
      {/* Full-resolution — crossfades in */}
      <Image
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
