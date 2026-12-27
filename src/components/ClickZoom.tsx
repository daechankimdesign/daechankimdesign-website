"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

/** How far an arrow key moves the view, in percent of the image. */
const PAN_STEP = 12.5;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-PAN_STEP, 0],
  ArrowRight: [PAN_STEP, 0],
  ArrowUp: [0, -PAN_STEP],
  ArrowDown: [0, PAN_STEP],
};

/**
 * Click-to-zoom viewport. Wraps content (a ProgressiveImage, in practice) in a
 * fixed-size clipping frame; a click or tap toggles a magnified view focused on
 * the clicked point, and while zoomed the focus pans to follow the pointer so
 * different regions can be inspected. Click/tap again to zoom back out.
 *
 * WHY A WRAPPER, not a replacement: ProgressiveImage owns a careful blur-up +
 * next/image crossfade. This only transforms the element from OUTSIDE, so the
 * loading behavior, the flat image-frame look, and the aspect box are all
 * untouched. The frame's size comes entirely from the child.
 *
 * The zoom and pan are applied imperatively (transform on the inner element,
 * transform-origin per animation frame), so React state holds only the on/off
 * toggle that drives the cursor — a pointer sweep never re-renders. The scale
 * transition is dropped under prefers-reduced-motion (the zoom snaps instead of
 * animating). It works on any pointer, touch included, because the trigger is an
 * explicit click rather than hover.
 *
 * For the keyboard and screen readers a button lies over the image: Enter or Space
 * zooms, the arrow keys move around, Escape or leaving zooms out. It lets the pointer
 * through, so mouse and touch still act on the frame itself.
 */
export function ClickZoom({
  children,
  zoomScale = 2,
  className,
}: {
  children: ReactNode;
  /** Magnification when zoomed in. */
  zoomScale?: number;
  className?: string;
}) {
  // State drives ONLY the cursor affordance; the transform is set imperatively so
  // a pan never re-renders and a re-render never fights the imperative transform.
  const t = useTranslations("Zoom");
  const hintId = useId();
  const [zoomed, setZoomed] = useState(false);
  const [reduce, setReduce] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const raf = useRef<number | null>(null);
  // The point in view while zoomed, in percent of the image.
  const origin = useRef({ x: 50, y: 50 });

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);

  const lookAt = (x: number, y: number) => {
    origin.current = { x, y };
    if (innerRef.current) innerRef.current.style.transformOrigin = `${x}% ${y}%`;
  };

  const setOrigin = (clientX: number, clientY: number) => {
    const frame = frameRef.current;
    if (!frame) return;
    const r = frame.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * 100;
    const y = ((clientY - r.top) / r.height) * 100;
    lookAt(x, y);
  };

  // Ask for the image at its zoomed size, or the zoom would only enlarge the
  // copy that fits the page. It loads off to the side first: changing `sizes`
  // straight away would blank the image until the larger one arrived.
  const sharpen = (inner: HTMLDivElement) => {
    const sizes = `${Math.ceil(inner.offsetWidth * zoomScale)}px`;
    for (const img of inner.querySelectorAll<HTMLImageElement>("img[srcset]")) {
      const large = new Image();
      large.sizes = sizes;
      large.srcset = img.srcset;
      large.decode().then(
        () => {
          img.sizes = sizes;
        },
        () => {}, // keep the one already showing
      );
    }
  };

  const zoom = (next: boolean) => {
    if (innerRef.current) {
      if (next) sharpen(innerRef.current);
      innerRef.current.style.transform = next ? `scale(${zoomScale})` : "scale(1)";
    }
    setZoomed(next);
  };

  const handleClick = (e: React.MouseEvent) => {
    // Focus the new zoom on the click point before scaling in.
    if (!zoomed) setOrigin(e.clientX, e.clientY);
    zoom(!zoomed);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (!zoomed || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape") {
      zoom(false);
      return;
    }
    const move = ARROWS[e.key];
    if (!move) return;
    e.preventDefault(); // the page would scroll
    const clamp = (v: number) => Math.min(100, Math.max(0, v));
    lookAt(clamp(origin.current.x + move[0]), clamp(origin.current.y + move[1]));
  };

  const handleMove = (e: React.MouseEvent) => {
    if (!zoomed) return;
    const { clientX, clientY } = e;
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => setOrigin(clientX, clientY));
  };

  useEffect(
    () => () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    },
    [],
  );

  return (
    <div
      ref={frameRef}
      className={`relative overflow-hidden ${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"} ${className ?? ""}`}
      onClick={handleClick}
      onMouseMove={handleMove}
    >
      <div
        ref={innerRef}
        className={`will-change-transform ${reduce ? "" : "transition-transform duration-300 ease-out"}`}
      >
        {children}
      </div>
      <button
        type="button"
        aria-label={t("label")}
        aria-pressed={zoomed}
        aria-describedby={hintId}
        onClick={(e) => {
          // A key press has no position, so it starts from the middle.
          e.stopPropagation();
          if (!zoomed) lookAt(50, 50);
          zoom(!zoomed);
        }}
        onKeyDown={handleKey}
        onBlur={(e) => {
          // Still the active element when only the window lost focus.
          if (zoomed && document.activeElement !== e.currentTarget) zoom(false);
        }}
        // Two tones, so the ring shows on any image. Inside, as the frame clips.
        className="pointer-events-none absolute inset-0 focus-visible:shadow-[inset_0_0_0_4px_var(--color-canvas)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fg"
      />
      <span id={hintId} hidden>
        {t("hint")}
      </span>
    </div>
  );
}
