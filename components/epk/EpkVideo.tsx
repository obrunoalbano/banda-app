"use client";

import { useState } from "react";
import { VIDEO_PROVIDER_LABELS, videoEmbedUrl, type VideoInfo } from "@/lib/video-link";
import { cx } from "@/components/ui/styles";
import styles from "./EpkPage.module.css";

/**
 * Vídeo do EPK: mostra só a capa; o player do YouTube/Vimeo carrega no clique (página leve no
 * celular e nenhum cookie de terceiros antes de a pessoa escolher assistir).
 */
export function EpkVideo({ video }: { video: VideoInfo }) {
  const [playing, setPlaying] = useState(false);
  const frame = cx(styles.quadro, video.vertical && styles.quadroVertical);
  return (
    <div className={cx(video.vertical && playing && styles.tocando)}>
      {playing ? (
        <div className={frame}>
          <iframe
            src={videoEmbedUrl(video)}
            title={video.title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            // O YouTube recusa o player sem saber de qual site ele foi aberto.
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : (
        <button
          type="button"
          className={frame}
          aria-label={`Assistir: ${video.title}`}
          onClick={() => setPlaying(true)}
        >
          {video.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- capa servida pelo CDN do YouTube/Vimeo
            <img src={video.thumbnailUrl} alt="" loading="lazy" />
          ) : null}
          <span className={styles.disco}>
            <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden="true">
              <path d="M1 1.5v21L21 12z" fill="currentColor" />
            </svg>
          </span>
        </button>
      )}
      <p className={styles.legenda}>
        <span>{video.title}</span>
        <span className={styles.origem}>{VIDEO_PROVIDER_LABELS[video.provider]}</span>
      </p>
    </div>
  );
}
