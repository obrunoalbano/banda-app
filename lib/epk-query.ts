import "server-only";
import { cache } from "react";
import type { BandType } from "@/app/generated/prisma/enums";
import type { VideoInfo } from "@/lib/video-link";
import { bandTypesText } from "@/lib/band-type";
import { freeEpk } from "@/lib/epk";
import { mediaUrl } from "@/lib/media-storage";
import { PLAN_SELECT } from "@/lib/plan-query";
import { resolvePlan, type BandPlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { getBandRating, listBandTestimonials } from "@/lib/review-query";
import type { Rating } from "@/lib/reviews";
import { todayDateOnly } from "@/lib/shows";

export type EpkImage = { small: string; large: string; width: number; height: number };

export type EpkTestimonial = { id: string; quote: string; author: string; role: string | null };

/** Tudo o que a página do EPK mostra. Só entra aqui o que a banda escolheu publicar. */
export type EpkContent = {
  band: { name: string; slug: string };
  tagline: string | null;
  /** "Banda autoral"; `null` = a banda não quis mostrar ou não informou o tipo. */
  typeText: string | null;
  release: string | null;
  cover: (EpkImage & { focus: number }) | null;
  photos: (EpkImage & { id: string })[];
  videos: (VideoInfo & { id: string })[];
  testimonials: EpkTestimonial[];
  /** De contratantes que contrataram a banda, que ela escolheu mostrar. Ela não altera o texto. */
  contractorTestimonials: EpkTestimonial[];
  /** Média das notas dos contratantes; `null` = ninguém avaliou ou a banda não quis mostrar. */
  rating: Rating | null;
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
  showBandType: true,
  showRating: true,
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

/** O que só o cadastro usa: a situação e as opções de mostrar o tipo e a nota, com os tipos marcados em Dados da banda. */
export type EpkSettings = { enabled: boolean; showBandType: boolean; showRating: boolean; bandTypes: BandType[] };

/** EPK da banda ativa (cadastro e prévia), publicado ou não. Banda sem EPK = tudo vazio. */
export async function getBandEpk(bandId: string): Promise<(EpkContent & EpkSettings) | null> {
  const [band, rating, received] = await Promise.all([
    prisma.band.findUnique({
      where: { id: bandId },
      select: { name: true, slug: true, types: true, epk: { select: epkSelect } },
    }),
    getBandRating(bandId),
    listBandTestimonials(bandId),
  ]);
  if (!band) return null;
  const { epk } = band;
  return {
    band: { name: band.name, slug: band.slug },
    enabled: epk?.enabled ?? false,
    showBandType: epk?.showBandType ?? false,
    showRating: epk?.showRating ?? false,
    bandTypes: band.types,
    typeText: epk?.showBandType ? bandTypesText(band.types) : null,
    tagline: epk?.tagline ?? null,
    release: epk?.release ?? null,
    cover:
      epk?.coverPath && epk.coverWidth && epk.coverHeight
        ? { ...image(epk.coverPath, epk.coverWidth, epk.coverHeight), focus: epk.coverFocus }
        : null,
    photos: (epk?.photos ?? []).map(({ id, path, width, height }) => ({ id, ...image(path, width, height) })),
    videos: epk?.videos ?? [],
    testimonials: epk?.testimonials ?? [],
    contractorTestimonials: received
      .filter((t) => t.shown)
      .map(({ id, quote, author, role }) => ({ id, quote, author, role })),
    rating: epk?.showRating ? rating : null,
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
