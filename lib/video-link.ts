import type { VideoProvider } from "@/app/generated/prisma/enums";

/**
 * Vídeos do EPK a partir do link do YouTube ou do Vimeo. Ver docs/epk.md.
 *
 * Nunca buscamos nem incorporamos a URL colada: extraímos o ID e montamos as URLs (sem SSRF, sem
 * iframe de terceiros). Título e capa vêm do oEmbed oficial de cada serviço. Com teste.
 */

export type VideoRef = { provider: VideoProvider; videoId: string; videoHash: string | null };
export type VideoInfo = VideoRef & {
  title: string;
  thumbnailUrl: string | null;
  /** Vídeo em pé (Shorts, gravação de celular). */
  vertical: boolean;
};

export const VIDEO_PROVIDER_LABELS: Record<VideoProvider, string> = { YOUTUBE: "YouTube", VIMEO: "Vimeo" };

export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
export const VIMEO_ID = /^[0-9]{5,12}$/;
export const VIMEO_HASH = /^[0-9a-f]{6,20}$/;

const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"]);

export function parseVideoLink(input: string): VideoRef | null {
  const value = input.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") return youtube(parts[0]);
  if (YOUTUBE_HOSTS.has(host)) {
    if (parts[0] === "watch") return youtube(url.searchParams.get("v"));
    return ["shorts", "live", "embed", "v"].includes(parts[0]) ? youtube(parts[1]) : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    // vimeo.com/<id>, /<id>/<hash>, /channels/<nome>/<id>, /groups/<nome>/videos/<id>, player: /video/<id>?h=<hash>
    const at = parts.findIndex((p) => VIMEO_ID.test(p));
    if (at < 0) return null;
    const hash = url.searchParams.get("h") ?? parts[at + 1] ?? "";
    return { provider: "VIMEO", videoId: parts[at], videoHash: VIMEO_HASH.test(hash) ? hash : null };
  }
  return null;
}

function youtube(id: string | null | undefined): VideoRef | null {
  return id && YOUTUBE_ID.test(id) ? { provider: "YOUTUBE", videoId: id, videoHash: null } : null;
}

/** O par serviço + ID é válido? (dados que voltam do navegador ao salvar) */
export function isValidVideoRef({ provider, videoId, videoHash }: VideoRef): boolean {
  if (provider === "YOUTUBE") return YOUTUBE_ID.test(videoId) && !videoHash;
  return VIMEO_ID.test(videoId) && (!videoHash || VIMEO_HASH.test(videoHash));
}

export function videoPageUrl({ provider, videoId, videoHash }: VideoRef): string {
  if (provider === "YOUTUBE") return `https://www.youtube.com/watch?v=${videoId}`;
  return `https://vimeo.com/${videoId}${videoHash ? `/${videoHash}` : ""}`;
}

/** Player incorporado. Só é carregado depois do clique, por isso já começa tocando. */
export function videoEmbedUrl({ provider, videoId, videoHash }: VideoRef): string {
  if (provider === "YOUTUBE") {
    return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`;
  }
  return `https://player.vimeo.com/video/${videoId}?autoplay=1&dnt=1${videoHash ? `&h=${videoHash}` : ""}`;
}

/** Só capas servidas pelos CDNs do YouTube e do Vimeo (o resto é descartado). */
export function safeVideoThumbnail(url: string | null | undefined): string | null {
  if (!url || url.length > 500) return null;
  return /^https:\/\/(i\.ytimg\.com\/vi\/[\w-]+\/\w+\.jpg|i\.vimeocdn\.com\/video\/[\w.\-/]+(\?[\w=&.%-]*)?)$/.test(url)
    ? url
    : null;
}

type FetchLike = typeof fetch;

/** Título, capa e formato do vídeo. `null` = não existe, é privado ou não permite incorporar. */
export async function fetchVideoInfo(ref: VideoRef, fetchImpl: FetchLike = fetch): Promise<VideoInfo | null> {
  // Pelo endereço de Shorts o YouTube informa o formato real; pelo comum, um Short vem como horizontal.
  // Vídeo que não é Short responde igual nos dois.
  const page = encodeURIComponent(
    ref.provider === "YOUTUBE" ? `https://www.youtube.com/shorts/${ref.videoId}` : videoPageUrl(ref),
  );
  const endpoint =
    ref.provider === "YOUTUBE"
      ? `https://www.youtube.com/oembed?format=json&url=${page}`
      : `https://vimeo.com/api/oembed.json?width=1280&url=${page}`;
  const res = await fetchImpl(endpoint, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if ([400, 401, 403, 404].includes(res.status)) return null;
  if (!res.ok) throw new Error(`oEmbed: HTTP ${res.status}`);
  const data = (await res.json()) as Record<"title" | "thumbnail_url" | "width" | "height", unknown>;
  const title = typeof data.title === "string" ? data.title.trim().slice(0, 160) : "";
  const vertical = Number(data.height) > Number(data.width);
  const thumbnail = typeof data.thumbnail_url === "string" ? data.thumbnail_url : null;
  return {
    ...ref,
    title: title || "Vídeo",
    vertical,
    thumbnailUrl:
      ref.provider === "YOUTUBE" ? await youtubeThumbnail(ref.videoId, vertical, fetchImpl) : safeVideoThumbnail(thumbnail),
  };
}

/**
 * Melhor capa disponível. As verticais (`oardefault`, `oar2`) e a HD (`maxresdefault`) só existem em
 * parte dos vídeos; `hqdefault` existe em todos.
 */
async function youtubeThumbnail(id: string, vertical: boolean, fetchImpl: FetchLike): Promise<string> {
  const url = (name: string) => `https://i.ytimg.com/vi/${id}/${name}.jpg`;
  const names = vertical ? ["oardefault", "oar2", "maxresdefault"] : ["maxresdefault"];
  const found = await Promise.all(
    names.map((name) =>
      fetchImpl(url(name), { method: "HEAD", signal: AbortSignal.timeout(3000) }).then(
        (res) => res.ok,
        () => false,
      ),
    ),
  );
  return url(names[found.indexOf(true)] ?? "hqdefault");
}
