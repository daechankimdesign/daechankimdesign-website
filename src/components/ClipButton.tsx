"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play } from "iconoir-react/solid";
import { useReducedMotion } from "@/lib/useReducedMotion";

/**
 * Whether a looping clip plays, and the switch for it. It plays by itself, except
 * under reduced motion, where it waits to be started. After a press, that choice
 * holds.
 *
 * A video also gets `video` and `onRunning` (see LazyVideo), so the button follows
 * what the browser really does: a phone saving power can refuse to start a video.
 */
export function useClip() {
  const reduce = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [running, setRunning] = useState<boolean | null>(null);
  const wanted = choice ?? !reduce;
  const playing = running ?? wanted;

  const toggle = useCallback(() => {
    setChoice(!playing);
    if (playing) video.current?.pause();
    // Refused, or not loaded yet: `autoPlay` then starts it once it can play.
    else video.current?.play().catch(() => {});
  }, [playing]);

  return { wanted, playing, chosen: choice !== null, toggle, video, onRunning: setRunning };
}

/**
 * The pause and play button in the corner of a looping clip: a 28px mark in a 44px
 * target. Its parent must be `relative`.
 */
export function ClipButton({
  playing,
  onToggle,
  name,
  className = "",
}: {
  playing: boolean;
  onToggle: () => void;
  /** Which clip, when a page has several and no figure to tell them apart. */
  name?: string;
  className?: string;
}) {
  const t = useTranslations("Clip");
  const label = t(playing ? "pause" : "play");
  const Icon = playing ? Pause : Play;
  return (
    <button
      type="button"
      // Hidden when scripts are off, where it could do nothing (lib/static-css.ts).
      data-clip-button
      aria-label={name ? `${label}: ${name}` : label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`group/clip absolute right-0 bottom-0 grid h-11 w-11 cursor-pointer place-items-center outline-none ${className}`}
    >
      {/* The ring is two-toned, so it shows on any picture. */}
      <span className="grid h-7 w-7 place-items-center rounded-full bg-canvas text-fg ring-1 ring-control transition-colors group-hover/clip:bg-fg group-hover/clip:text-canvas group-focus-visible/clip:ring-2 group-focus-visible/clip:ring-canvas group-focus-visible/clip:outline-2 group-focus-visible/clip:outline-offset-2 group-focus-visible/clip:outline-fg">
        <Icon width={14} height={14} aria-hidden />
      </span>
    </button>
  );
}
