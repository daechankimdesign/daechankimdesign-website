"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { Link } from "@/i18n/navigation";
import { Bookmark, FlaskSolid } from "iconoir-react";
import { ClipButton, useClip } from "./ClipButton";
import { LazyVideo } from "./LazyVideo";
import { ProgressiveImage } from "./ProgressiveImage";
import { drawHighlight } from "@/lib/highlight";
import type { BoardItem, Span } from "@/lib/mdx";
import posthog from "@/lib/analytics";

const isVideo = (src: string) => /\.mp4($|\?)/i.test(src);
// A tile image in these formats is taken to be animated, so it gets a pause button.
const isMoving = (src: string) => /\.(gif|webp)($|\?)/i.test(src);

// Fixed ratio + representative dims per span tier (Phase 1: rhythm from SIZE, not
// per-item ratio). `sizes` decides which width /api/media sends.
const TIER: Record<Span, { w: number; h: number; sizes: string }> = {
  standard: {
    w: 1200,
    h: 900, // 4:3
    sizes: "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 30vw",
  },
  feature: {
    w: 1500,
    h: 1000, // 3:2
    sizes: "(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 46vw",
  },
  wide: {
    w: 1600,
    h: 900, // 16:9
    sizes: "(max-width: 1024px) 100vw, 62vw",
  },
};

/**
 * One tile on the work board. The whole tile is a single Link to its detail page
 * (case-study or play, resolved from the item's `basePath`). Media sits flush and
 * flat (image-frame rule: no rounded/border on content images), with the caption
 * block beneath: a type eyebrow, the title, a clamped one-line descriptor, and a
 * tag row — all using the project's existing type tokens.
 *
 * Hover: the title gets the shared hand-drawn highlighter — drawn on pointer-in,
 * wiped out left→right on pointer-out — the SAME mark the About experience items
 * use, instead of a plain opacity dim.
 */
export function WorkTile({
  item,
  typeLabel,
  statusLabel,
  priority = false,
  halfOnPhone = false,
  turn,
}: {
  item: BoardItem;
  /** Localized "Case Study" / "Play" label for the eyebrow. */
  typeLabel: string;
  /** Localized "Shipped" / "Concept" label. Omitted ⇒ no status badge. */
  statusLabel?: string;
  /** Eager-load this tile's image (use only for the first/LCP tile). */
  priority?: boolean;
  /** The tile takes half the row on phones, so its image can be smaller. */
  halfOnPhone?: boolean;
  /** On paper: the media is a print lying on the page at this angle (paper.css). */
  turn?: number;
}) {
  const reduce = useReducedMotion();
  const clip = useClip();
  const markRef = useRef<HTMLSpanElement>(null);
  const wipeRef = useRef<(() => void) | null>(null);
  const removeRef = useRef<(() => void) | null>(null);

  const drawOnHover = () => {
    const { wipe, remove } = drawHighlight(markRef.current, {
      instant: !!reduce,
    });
    wipeRef.current = wipe;
    removeRef.current = remove;
  };
  const wipeOnLeave = () => {
    wipeRef.current?.();
    wipeRef.current = null;
  };
  // Instant cleanup on unmount (e.g. when filtered out) so no rough-notation
  // observers leak.
  useEffect(() => () => removeRef.current?.(), []);

  const { frontmatter, slug, images, basePath, span, type } = item;
  const tier = TIER[span];
  // Type badge — a filled pill keyed to the type. Comparable neutrals from the
  // monochrome palette (no new hues): case study reads stronger (inverted dark),
  // play softer (light surface), so the two feel like one set.
  const typeBadge =
    type === "projects"
      ? "bg-fg text-canvas"
      : "border border-hairline text-fg";
  // Leading glyph keyed to type: bookmark = Project, flask = Experiment.
  const TypeIcon = type === "projects" ? Bookmark : FlaskSolid;
  const ratio = `${tier.w} / ${tier.h}`;

  // Resolve media: the first still is the poster/image; the first .mp4 (if any,
  // e.g. a curated `cover`) makes this a motion tile. cover overrides images[]
  // upstream, so scanning images[] finds both.
  const still = images.find((s) => !isVideo(s)) ?? frontmatter.thumbnail;
  const video = images.find(isVideo);

  return (
    <div className="group relative" onMouseEnter={drawOnHover} onMouseLeave={wipeOnLeave}>
      <Link
        href={`${basePath}/${slug}`}
        className="block no-underline"
        onClick={() =>
          posthog.capture("work_tile_clicked", {
            item_slug: slug,
            item_title: frontmatter.title,
            item_type: item.type,
          })
        }
      >
        {/* Media — flat, borderless. A 2% black veil rests over it and lifts on
            hover (the whole tile is the hover group). */}
        <div
          className={turn === undefined ? "relative mb-4" : "pp-print"}
          style={turn === undefined ? undefined : ({ "--r": turn } as CSSProperties)}
        >
          {video ? (
            <LazyVideo
              // Reduced motion: the poster only, until the reader starts it.
              src={!clip.wanted && !clip.chosen && still ? undefined : video}
              play={clip.wanted}
              video={clip.video}
              onRunning={clip.onRunning}
              poster={still}
              // The poster already shows, so the video can wait until it is seen.
              margin="0px"
              label={frontmatter.title}
              className="w-full bg-surface-subtle object-cover"
              style={{ aspectRatio: ratio }}
            />
          ) : still ? (
            <ProgressiveImage
              src={still}
              alt={frontmatter.title}
              width={tier.w}
              height={tier.h}
              // 55, not 50: a wide image is cropped to the tile.
              sizes={halfOnPhone ? tier.sizes.replace("(max-width: 640px) 100vw", "(max-width: 640px) 55vw") : tier.sizes}
              priority={priority}
              playing={clip.playing}
              fit={frontmatter.thumbnailFit}
              background={frontmatter.thumbnailFit === "contain" ? frontmatter.thumbnailBackground : undefined}
            />
          ) : (
            <div
              className="w-full bg-surface-subtle"
              style={{ aspectRatio: ratio }}
            />
          )}
          <span
            aria-hidden
            // 2% of the INK token, not literal black, so the resting veil stays a
            // visible hover affordance on the dark canvas too.
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--color-fg) 2%, transparent)",
            }}
            className="pointer-events-none absolute inset-0 transition-opacity duration-300 group-hover:opacity-0"
          />
        </div>

        {/* Eyebrow — type badge (filled). */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-caption inline-flex items-center gap-1.5 px-2.5 py-1 ${typeBadge}`}
          >
            <TypeIcon aria-hidden width={14} height={14} strokeWidth={1.5} />
            {typeLabel}
          </span>
        </div>

        {/* Title — hand-drawn highlighter on hover (see ExperienceItem), not a dim.
            `hl-host` (position:relative) anchors rough-notation's absolutely-
            positioned SVG to THIS title, not the transformed RevealOnView wrapper —
            otherwise the marker's origin shifts when the reveal transform changes
            and it strays to the page's left edge. */}
        <h3 className="text-h3 mt-2 text-fg hl-host">
          <span ref={markRef} className="hl-mark">
            {frontmatter.title}
          </span>
        </h3>

        {/* Meta — status (Shipped/Concept) + tools + year, in that order.
            (disciplines live in the filter rail, not here). */}
        {(() => {
          const meta = [
            item.status && statusLabel ? statusLabel : null,
            ...item.tools,
            item.year,
          ].filter(Boolean);
          return meta.length > 0 ? (
            <p className="text-caption mt-3 text-fg-muted uppercase">
              {meta.join("  ·  ")}
            </p>
          ) : null;
        })()}
      </Link>
      {/* A link cannot hold a button, so the button lies over the media from beside
          it, in a box of the same shape. While the clip plays, a mouse sees it on
          hover; a touch screen, which has no hover, always does. */}
      {video || (still && isMoving(still)) ? (
        <div className="pointer-events-none absolute inset-x-0 top-0" style={{ aspectRatio: ratio }}>
          <ClipButton
            playing={clip.playing}
            onToggle={clip.toggle}
            name={frontmatter.title}
            className={`pointer-events-auto transition-opacity duration-300 ${
              clip.playing
                ? "group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0"
                : ""
            }`}
          />
        </div>
      ) : null}
    </div>
  );
}
