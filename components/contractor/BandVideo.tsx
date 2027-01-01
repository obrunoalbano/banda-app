"use client";

import { PlayIcon } from "@/components/ui/icons";
import { cx } from "@/components/ui/styles";
import { videoEmbedUrl, type VideoInfo } from "@/lib/video-link";
import { useState } from "react";

/** Vídeo do EPK na página da banda: só a capa; o player carrega no clique. */
export function BandVideo({ video }: { video: VideoInfo }) {
  const [playing, setPlaying] = useState(false);
  const frame = "relative block aspect-video w-full overflow-hidden rounded-lg bg-surface-sunken";
  return (
    <div className={cx(playing && video.vertical && "sm:max-w-64")}>
      {playing ? (
        <div className={cx(frame, video.vertical && "aspect-[9/16]")}>
          <iframe
            src={videoEmbedUrl(video)}
            title={video.title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="size-full border-0"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Assistir: ${video.title}`}
          className={cx(frame, "outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2")}
        >
          {video.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- capa servida pelo CDN do YouTube/Vimeo
            <img src={video.thumbnailUrl} alt="" loading="lazy" className="size-full object-cover" />
          ) : null}
          <span className="absolute left-1/2 top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-fg">
            <PlayIcon className="ml-0.5 size-5" aria-hidden />
          </span>
        </button>
      )}
      <p className="mt-2 break-words text-sm text-fg">{video.title}</p>
    </div>
  );
}
