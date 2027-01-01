/**
 * Avaliações de bandas pelos contratantes (docs/contratantes.md §4): nota de 0 a 5, que entra na média da
 * banda (Início), e depoimento. A banda escolhe o que aparece no EPK. Puro, seguro para client, com teste.
 */
import type { TestimonialStatus } from "@/app/generated/prisma/enums";
import type { Tone } from "@/components/ui/styles";

export const MAX_STARS = 5;

export const REVIEW_LIMITS = {
  quote: 600,
  author: 120,
  role: 160,
  /** Depoimentos de contratantes no EPK (à parte dos que a banda escreve). */
  shown: 8,
} as const;

/** Mensagem que a banda envia com o link de avaliação do show. */
export const reviewRequestText = ({ band, date, url }: { band: string; date: string; url: string }) =>
  `${band}: como foi o show de ${date}? Conte pra gente, é rapidinho: ${url}`;

/** Situação do depoimento, como o contratante vê. */
export const TESTIMONIAL_STATUS: Record<TestimonialStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Aguardando a banda", tone: "info" },
  ACCEPTED: { label: "No EPK da banda", tone: "success" },
  REFUSED: { label: "Fora do EPK da banda", tone: "neutral" },
};

const averageFmt = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export type Rating = { average: number; count: number };

/** "4,7" */
export const averageLabel = (average: number) => averageFmt.format(average);

/** "1 avaliação de contratante", "12 avaliações de contratantes". */
export const ratingCountLabel = (count: number) =>
  count === 1 ? "1 avaliação de contratante" : `${count} avaliações de contratantes`;

export const starsLabel = (stars: number) => `${stars} de ${MAX_STARS}`;

export type Testimonial = { quote: string | null; role: string | null };

/** Texto ou assinatura mudou: a banda precisa aceitar de novo. */
export function testimonialChanged(before: Testimonial | null, after: Testimonial): boolean {
  return (before?.quote ?? null) !== after.quote || (!!after.quote && (before?.role ?? null) !== after.role);
}

export type HiredRequest = { bandId: string | null; bandName: string; hiredDate: Date };

export type HiredBand = {
  /** `null` = a banda não existe mais. */
  bandId: string | null;
  name: string;
  shows: number;
  /** Próximo show (hoje conta); sem nenhum pela frente, `null`. */
  next: Date | null;
  /** Último show que já passou. */
  last: Date | null;
};

/**
 * Avaliar só depois do show: a partir do dia seguinte ao primeiro show com a banda.
 * Devolve o dia em que abre, ou `null` se já houve show (aberta).
 */
export function reviewOpensOn({ next, last }: Pick<HiredBand, "next" | "last">): Date | null {
  return last || !next ? null : new Date(next.getTime() + 24 * 60 * 60_000);
}

/** Uma linha por banda. Primeiro quem tem show pela frente, do mais próximo; depois, o show mais recente. */
export function groupHiredBands(requests: HiredRequest[], today: Date): HiredBand[] {
  const bands = new Map<string, HiredBand>();
  for (const r of requests) {
    const key = r.bandId ?? `nome:${r.bandName}`;
    const band = bands.get(key) ?? { bandId: r.bandId, name: r.bandName, shows: 0, next: null, last: null };
    band.shows += 1;
    if (r.hiredDate >= today) {
      if (!band.next || r.hiredDate < band.next) band.next = r.hiredDate;
    } else if (!band.last || r.hiredDate > band.last) band.last = r.hiredDate;
    bands.set(key, band);
  }
  return [...bands.values()].sort((a, b) => {
    if (a.next && b.next) return a.next.getTime() - b.next.getTime();
    if (a.next || b.next) return a.next ? -1 : 1;
    return b.last!.getTime() - a.last!.getTime();
  });
}
