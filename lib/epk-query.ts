import "server-only";
import { cache } from "react";
import type { VideoInfo } from "@/lib/video-link";
import { freeEpk } from "@/lib/epk";
import { mediaUrl } from "@/lib/media-storage";
import { PLAN_SELECT } from "@/lib/plan-query";
import { resolvePlan, type BandPlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { todayDateOnly } from "@/lib/shows";

export type EpkImage = { small: string; large: string; width: number; height: number };

/** Tudo o que a página do EPK mostra. Só entra aqui o que a banda escolheu publicar. */
export type EpkContent = {
  band: { name: string; slug: string };
  tagline: string | null;
  release: string | null;
  cover: (EpkImage & { focus: number }) | null;
  photos: (EpkImage & { id: string })[];
  videos: (VideoInfo & { id: string })[];
  testimonials: { id: string; quote: string; author: string; role: string | null }[];
};

/** O que a página mostra no plano da banda (o cadastro guarda tudo). */
export function epkForPlan<T extends EpkContent>(epk: T, plan: Pick<BandPlan, "isPro">): T {
  return plan.isPro ? epk : freeEpk(epk);
}

/** Página pública: conteúdo já no plano da banda; `showBrand` = rodapé com a marca do app (Grátis). */
export type PublicEpk = EpkContent & { showBrand: boolean };

const byPosition = { orderBy: { position: "asc" as const } };

const epkSelect = {
  enabled: true,
  tagline: true,
  release: true,
  coverPath: true,
  coverWidth: true,
  coverHeight: true,
  coverFocus: true,
  photos: { ...byPosition, select: { id: true, path: true, width: true, height: true } },
  videos: {
    ...byPosition,
    select: {
      id: true,
      provider: true,
      videoId: true,
      videoHash: true,
      title: true,
      thumbnailUrl: true,
      vertical: true,
    },
  },
  testimonials: { ...byPosition, select: { id: true, quote: true, author: true, role: true } },
};

const image = (path: string, width: number, height: number): EpkImage => ({
  small: mediaUrl(path, "small"),
  large: mediaUrl(path, "large"),
  width,
  height,
});

/** EPK da banda ativa (cadastro e prévia), publicado ou não. Banda sem EPK = tudo vazio. */
export async function getBandEpk(bandId: string): Promise<(EpkContent & { enabled: boolean }) | null> {
  const band = await prisma.band.findUnique({
    where: { id: bandId },
    select: { name: true, slug: true, epk: { select: epkSelect } },
  });
  if (!band) return null;
  const { epk } = band;
  return {
    band: { name: band.name, slug: band.slug },
    enabled: epk?.enabled ?? false,
    tagline: epk?.tagline ?? null,
    release: epk?.release ?? null,
    cover:
      epk?.coverPath && epk.coverWidth && epk.coverHeight
        ? { ...image(epk.coverPath, epk.coverWidth, epk.coverHeight), focus: epk.coverFocus }
        : null,
    photos: (epk?.photos ?? []).map(({ id, path, width, height }) => ({ id, ...image(path, width, height) })),
    videos: epk?.videos ?? [],
    testimonials: epk?.testimonials ?? [],
  };
}

/**
 * EPK publicado. `null` = banda inexistente, desativada ou EPK não publicado (mesma resposta, não
 * revela existência). `cache` deduplica entre generateMetadata e a página.
 */
export const getPublicEpk = cache(async (slug: string): Promise<PublicEpk | null> => {
  const band = await prisma.band.findFirst({
    where: { slug: slug.toLowerCase(), disabledAt: null, epk: { enabled: true } },
    select: { id: true, ...PLAN_SELECT },
  });
  const epk = band && (await getBandEpk(band.id));
  if (!epk) return null;
  const plan = resolvePlan(band, todayDateOnly());
  return { ...epkForPlan(epk, plan), showBrand: !plan.isPro };
});
