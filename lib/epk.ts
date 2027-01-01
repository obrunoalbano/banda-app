/**
 * Regras do EPK (press kit) da banda. Funções puras, seguras para client — com teste.
 * Página pública: /b/<slug>/epk; cadastro: /epk. Ver docs/epk.md.
 */

import { FREE_LIMITS } from "@/lib/plans";

export const EPK_LIMITS = {
  tagline: 140,
  release: 4000,
  photos: 12,
  videos: 6,
  testimonials: 8,
  quote: 600,
  /** Arquivo escolhido pela pessoa (antes de reduzir no navegador). */
  maxFileBytes: 25 * 1024 * 1024,
  /** Imagem já reduzida que chega na API (a Vercel recusa corpos acima de 4,5 MB). */
  maxUploadBytes: 4 * 1024 * 1024,
  acceptedTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

export const EPK_PHOTO_LABEL = "JPG, PNG ou WebP, até 25 MB";

/** Larguras geradas no envio. `small` = celular, `large` = computador. */
export const EPK_IMAGE = {
  cover: { small: 1400, large: 2400, minWidth: 1000 },
  photo: { small: 800, large: 1600, minWidth: 500 },
} as const;
export type EpkImageKind = keyof typeof EPK_IMAGE;

/** Release em parágrafos (cada quebra de linha separa um). */
export function releaseParagraphs(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export type EpkSection = "capa" | "release" | "fotos" | "videos" | "depoimentos";

export const EPK_SECTION_LABELS: Record<EpkSection, string> = {
  capa: "Capa",
  release: "Release",
  videos: "Vídeos",
  fotos: "Fotos",
  depoimentos: "Depoimentos",
};

/** Seções ainda vazias. A capa só conta como pronta com foto e frase. */
export function missingEpkSections(epk: {
  tagline: string | null;
  hasCover: boolean;
  release: string | null;
  photos: number;
  videos: number;
  testimonials: number;
}): EpkSection[] {
  const missing: EpkSection[] = [];
  if (!epk.hasCover || !epk.tagline) missing.push("capa");
  if (releaseParagraphs(epk.release).length === 0) missing.push("release");
  if (epk.videos === 0) missing.push("videos");
  if (epk.photos === 0) missing.push("fotos");
  if (epk.testimonials === 0) missing.push("depoimentos");
  return missing;
}

/** Seções que o plano Grátis não mostra na página nem no cadastro. */
export const PRO_EPK_SECTIONS: readonly EpkSection[] = ["fotos", "depoimentos"];

/** Conteúdo do EPK no plano Grátis: capa, frase, release, nota e o primeiro vídeo. O resto fica guardado. */
export function freeEpk<
  T extends { photos: unknown[]; videos: unknown[]; testimonials: unknown[]; contractorTestimonials: unknown[] },
>(epk: T): T {
  return {
    ...epk,
    photos: [],
    videos: epk.videos.slice(0, FREE_LIMITS.epkVideos),
    testimonials: [],
    contractorTestimonials: [],
  };
}

/** Publicar exige o básico para a página não sair vazia. Mensagem de bloqueio ou `null`. */
export function epkPublishBlock(epk: { hasCover: boolean; release: string | null }): string | null {
  const missing = [
    !epk.hasCover && "a foto de capa",
    releaseParagraphs(epk.release).length === 0 && "o release",
  ].filter(Boolean);
  return missing.length ? `Antes de publicar, adicione ${missing.join(" e ")}.` : null;
}

/* ── Fotos em linhas justificadas ── */

export type PhotoRow = { start: number; count: number; ratioSum: number };

/**
 * Divide as fotos em linhas de altura parecida, sem cortar nenhuma: numa linha, a soma das proporções
 * (largura ÷ altura) define a altura. Escolhe as quebras que deixam as somas mais perto de `target`.
 */
export function photoRows(ratios: number[], target: number): PhotoRow[] {
  const best: { cost: number; from: number }[] = [{ cost: 0, from: 0 }];
  for (let end = 1; end <= ratios.length; end++) {
    best[end] = { cost: Infinity, from: 0 };
    let sum = 0;
    for (let start = end - 1; start >= 0; start--) {
      sum += ratios[start];
      // Desvio relativo: linha com o dobro ou com a metade da soma ideal pesa igual.
      const cost = best[start].cost + Math.log(sum / target) ** 2;
      if (cost < best[end].cost) best[end] = { cost, from: start };
    }
  }
  const rows: PhotoRow[] = [];
  for (let end = ratios.length; end > 0; end = best[end].from) {
    const start = best[end].from;
    const ratioSum = ratios.slice(start, end).reduce((a, b) => a + b, 0);
    rows.unshift({ start, count: end - start, ratioSum });
  }
  return rows;
}

/** Soma ideal por linha e soma mínima (linha com menos que isso não estica até a borda). */
export const PHOTO_ROW = {
  wide: { target: 3.2, min: 2.2, gap: 14 },
  narrow: { target: 1.6, min: 0.66, gap: 10 },
} as const;

/** Largura CSS de cada foto (na ordem recebida) para um dos dois tamanhos de tela. */
export function photoWidths(ratios: number[], size: keyof typeof PHOTO_ROW): string[] {
  const { target, min, gap } = PHOTO_ROW[size];
  return photoRows(ratios, target).flatMap(({ start, count, ratioSum }) =>
    ratios.slice(start, start + count).map((ratio) => {
      const share = ratio / Math.max(ratioSum, min);
      // Arredonda para baixo: um pixel a mais jogaria a última foto para a linha seguinte.
      const pct = Math.floor(share * 1e5) / 1e3;
      const gaps = Math.ceil((count - 1) * gap * share * 100) / 100;
      return `calc(${pct}% - ${gaps}px)`;
    }),
  );
}

/* ── Vídeos em blocos ── */

export type VideoBlock = "solo" | "pair" | "feature" | "trio" | "tall";
type WideBlock = Exclude<VideoBlock, "tall">;
const BLOCK_SIZE: Record<WideBlock, number> = { solo: 1, pair: 2, feature: 3, trio: 3 };

const WIDE_BLOCKS: Record<number, WideBlock[]> = {
  0: [],
  1: ["solo"],
  2: ["pair"],
  3: ["feature"],
  4: ["pair", "pair"],
  5: ["feature", "pair"],
  6: ["feature", "trio"],
};

/**
 * Agrupa os vídeos para não sobrar espaço vazio. Horizontais e verticais ficam em blocos separados
 * (lado a lado teriam alturas muito diferentes); vem antes o formato do primeiro vídeo da lista.
 * Entre os horizontais, com 3 ou mais (menos 4), o primeiro ganha destaque.
 */
export function videoBlocks<T extends { vertical: boolean }>(videos: T[]): { type: VideoBlock; videos: T[] }[] {
  const list = videos.slice(0, EPK_LIMITS.videos);
  const wide = list.filter((v) => !v.vertical);
  const tall = list.filter((v) => v.vertical);
  let at = 0;
  const blocks: { type: VideoBlock; videos: T[] }[] = WIDE_BLOCKS[wide.length].map((type) => {
    const block = { type, videos: wide.slice(at, at + BLOCK_SIZE[type]) };
    at += BLOCK_SIZE[type];
    return block;
  });
  if (tall.length === 0) return blocks;
  const tallBlock = { type: "tall" as const, videos: tall };
  return list[0].vertical ? [tallBlock, ...blocks] : [...blocks, tallBlock];
}

/** Nova ordem válida: exatamente os mesmos ids, sem repetição. */
export function isSameSet(ids: string[], current: string[]): boolean {
  const set = new Set(ids);
  return ids.length === current.length && set.size === ids.length && current.every((id) => set.has(id));
}
