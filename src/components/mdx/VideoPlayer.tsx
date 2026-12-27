import { useTranslations } from "next-intl";
import { Clip } from "./Clip";

type VideoPlayerProps = {
  /** gif: a real .gif · video: CDN .mp4/.webm (autoplay loop muted) · embed: YouTube/Vimeo */
  type: "gif" | "video" | "embed";
  src: string;
  poster?: string;
  caption?: string;
  /** What a silent clip shows, when no caption says it. */
  alt?: string;
  width?: number;
  height?: number;
};

export function VideoPlayer({
  type,
  src,
  poster,
  caption,
  alt,
  width = 1600,
  height = 900,
}: VideoPlayerProps) {
  const t = useTranslations("Clip");
  let media: React.ReactNode;

  if (type !== "embed") {
    media = (
      <Clip type={type} src={src} poster={poster} label={alt ?? caption} width={width} height={height} />
    );
  } else {
    media = (
      <div
        className="relative w-full"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <iframe
          src={src}
          title={alt ?? caption ?? t("embed")}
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
