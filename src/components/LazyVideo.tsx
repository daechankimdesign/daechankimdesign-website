"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { mediaUrl } from "@/lib/media";
import { useNear } from "@/lib/useNear";

/** How long a video that is ready gets to start by itself before it counts as stopped. */
const START_MS = 500;

/**
 * A silent looping video that asks for nothing until it is needed: the poster
 * one screen away, the video itself within `margin`. The browser then plays it
 * and pauses it off screen, as it does for any autoplaying video.
 *
 * It must come with a ClipButton: `play`, `video` and `onRunning` are from useClip.
 */
export function LazyVideo({
  src,
  poster,
  play,
  video,
  onRunning,
  margin = "100% 0px",
  label,
  className,
  style,
}: {
  /** Leave out to show only the poster. */
  src?: string;
  poster?: string;
  /** Whether it plays by itself. */
  play: boolean;
  video: RefObject<HTMLVideoElement | null>;
  /** Told when the video starts and stops. */
  onRunning: (running: boolean) => void;
  /** How far from the viewport the video starts to load. */
  margin?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const posterNear = useNear(video, "100% 0px");
  const near = useNear(video, margin);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Removing `autoPlay` does not stop a video that is already playing.
  useEffect(() => {
    if (!play) video.current?.pause();
  }, [play, video]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Safari on a phone shows nothing for a stopped video with no poster, unless it is
  // asked for a moment in it.
  const file = src && !poster ? `${src}#t=0.001` : src;
  const shared = { loop: true, muted: true, playsInline: true, "aria-label": label, className, style };
  return (
    <>
      <video
        {...shared}
        ref={video}
        src={near ? file : undefined}
        // `still`: a tile's poster can be its animated thumbnail.
        poster={poster && posterNear ? mediaUrl(poster, 1280, true) : undefined}
        autoPlay={play}
        onPlay={() => onRunning(true)}
        onPause={() => onRunning(false)}
        onCanPlayThrough={(e) => {
          const el = e.currentTarget;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => onRunning(!el.paused), START_MS);
        }}
      />
      {/* Without scripts nothing can tell when it is near, so it loads at once, with
          the browser's own controls. */}
      <noscript>
        <style>{`video:not([src]){display:none}`}</style>
        <video {...shared} src={src} poster={poster && mediaUrl(poster, 1280, true)} autoPlay controls />
      </noscript>
    </>
  );
}
