import { LazyVideo } from "../LazyVideo";
import { MediaImg } from "../MediaImage";

type VideoPlayerProps = {
  /** gif: a real .gif · video: CDN .mp4/.webm (autoplay loop muted) · embed: YouTube/Vimeo */
  type: "gif" | "video" | "embed";
  src: string;
  poster?: string;
  caption?: string;
  width?: number;
  height?: number;
};

export function VideoPlayer({
  type,
  src,
  poster,
  caption,
  width = 1600,
  height = 900,
}: VideoPlayerProps) {
  let media: React.ReactNode;

  if (type === "gif") {
    media = (
      <MediaImg src={src} mediaWidth={1280} alt={caption ?? ""} loading="lazy" className="h-auto w-full" />
    );
  } else if (type === "video") {
    media = (
      <LazyVideo
        src={src}
        poster={poster}
        className="h-auto w-full"
        // Holds the space until the video loads; `auto` then uses its real shape.
        style={{ aspectRatio: `auto ${width} / ${height}` }}
      />
    );
  } else {
    media = (
      <div
        className="relative w-full"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <iframe
          src={src}
          title={caption ?? "Embedded video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
          className="absolute inset-0 h-full w-full"
        />
      </div>
    );
  }

  return (
    <figure className="my-8">
      {media}
      {caption ? (
        <figcaption className="text-note mt-2 text-fg-muted">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
