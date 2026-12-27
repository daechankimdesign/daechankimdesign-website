"use client";

import { ClipButton, useClip } from "../ClipButton";
import { LazyVideo } from "../LazyVideo";
import { MediaImg } from "../MediaImage";

/** A looping clip in an article, a video or an animated image, with its pause button. */
export function Clip({
  type,
  src,
  poster,
  label,
  width,
  height,
}: {
  type: "gif" | "video";
  src: string;
  poster?: string;
  /** What the clip shows, for a reader who cannot see it. */
  label?: string;
  width: number;
  height: number;
}) {
  const { wanted, playing, toggle, video, onRunning } = useClip();
  return (
    <div className="relative">
      {type === "gif" ? (
        <MediaImg
          src={src}
          mediaWidth={1280}
          // An animated image cannot be stopped, so its first frame takes its place.
          still={!playing}
          alt={label ?? ""}
          loading="lazy"
          className="h-auto w-full"
        />
      ) : (
        <LazyVideo
          src={src}
          poster={poster}
          play={wanted}
          video={video}
          onRunning={onRunning}
          label={label}
          className="h-auto w-full"
          // Holds the space until the video loads; `auto` then uses its real shape.
          style={{ aspectRatio: `auto ${width} / ${height}` }}
        />
      )}
      <ClipButton playing={playing} onToggle={toggle} />
    </div>
  );
}
