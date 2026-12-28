"use client";

import { arrayMove } from "@dnd-kit/sortable";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextField } from "@/components/ui/fields";
import { AddIcon } from "@/components/ui/icons";
import { EPK_LIMITS } from "@/lib/epk";
import { VIDEO_PROVIDER_LABELS, type VideoInfo } from "@/lib/video-link";
import { useEpkSection } from "./epk-hooks";
import { ItemActions, SaveRow } from "./EpkParts";

const keyOf = (v: VideoInfo) => `${v.provider}:${v.videoId}`;

/** Vídeos do YouTube e do Vimeo: entram pelo link, com título e capa preenchidos sozinhos. */
export function EpkVideosSection({ videos }: { videos: VideoInfo[] }) {
  const section = useEpkSection<VideoInfo[]>(
    videos.map(({ provider, videoId, videoHash, title, thumbnailUrl }) => ({
      provider,
      videoId,
      videoHash,
      title,
      thumbnailUrl,
    })),
  );
  const { draft, setDraft } = section;
  const [link, setLink] = useState("");
  const [lookup, setLookup] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null });
  const full = draft.length >= EPK_LIMITS.videos;

  async function add() {
    const fail = (error: string) => setLookup({ loading: false, error });
    if (!link.trim()) return fail("Cole o link do vídeo.");
    setLookup({ loading: true, error: null });
    try {
      const res = await fetch("/api/epk/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return fail(typeof data.error === "string" ? data.error : "Não foi possível buscar o vídeo.");
      const video = data as VideoInfo;
      if (draft.some((v) => keyOf(v) === keyOf(video))) return fail("Este vídeo já está na lista.");
      setDraft((list) => [...list, video]);
      setLink("");
      setLookup({ loading: false, error: null });
    } catch {
      fail("Falha de conexão. Tente de novo.");
    }
  }

  return (
    <Card
      title="Vídeos"
      description={`Do YouTube ou do Vimeo, até ${EPK_LIMITS.videos}. O primeiro ganha destaque: prefira um ao vivo.`}
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void section.save({ videos: draft }, "Vídeos salvos.");
        }}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <TextField
              label="Link do vídeo"
              className="flex-1"
              inputMode="url"
              autoCapitalize="none"
              placeholder="https://www.youtube.com/watch?v=…"
              value={link}
              disabled={full}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                // Enter busca o vídeo em vez de salvar a seção.
                if (e.key === "Enter") {
                  e.preventDefault();
                  void add();
                }
              }}
            />
            <Button variant="secondary" icon={AddIcon} loading={lookup.loading} disabled={full} onClick={() => void add()}>
              Adicionar vídeo
            </Button>
          </div>
          {lookup.error ? <Alert>{lookup.error}</Alert> : null}
          {full ? (
            <p className="text-sm text-fg-muted">Limite de {EPK_LIMITS.videos} vídeos. Remova um para adicionar outro.</p>
          ) : null}
        </div>

        {draft.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {draft.map((video, i) => (
              <li key={keyOf(video)} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                {video.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- capa servida pelo CDN do YouTube/Vimeo
                  <img
                    src={video.thumbnailUrl}
                    alt=""
                    className="aspect-video w-40 shrink-0 rounded-md bg-surface-sunken object-cover"
                  />
                ) : (
                  <div className="aspect-video w-40 shrink-0 rounded-md bg-surface-sunken" />
                )}
                <TextField
                  label="Título"
                  className="min-w-0 flex-1"
                  required
                  maxLength={160}
                  value={video.title}
                  hint={VIDEO_PROVIDER_LABELS[video.provider]}
                  onChange={(e) =>
                    setDraft((list) => list.map((v, at) => (at === i ? { ...v, title: e.target.value } : v)))
                  }
                />
                <ItemActions
                  name={`vídeo ${i + 1}`}
                  index={i}
                  count={draft.length}
                  onMove={(to) => setDraft((list) => arrayMove(list, i, to))}
                  onRemove={() => setDraft((list) => list.filter((_, at) => at !== i))}
                />
              </li>
            ))}
          </ul>
        ) : null}

        <SaveRow {...section} label="Salvar vídeos" />
      </form>
    </Card>
  );
}
