import "server-only";
import type { Prisma } from "@/app/generated/prisma/client";
import { bandCardSelect, bandImageUrls } from "@/lib/contractor-query";
import { toBandCard, visibleBandWhere } from "@/lib/contractor-search";
import { prisma } from "@/lib/prisma";
import { groupHiredBands, reviewOpensOn, type Rating } from "@/lib/reviews";
import { todayDateOnly } from "@/lib/shows";

/** Show contratado com a banda que já aconteceu (o dia do show ainda não conta). */
export const playedRequestWhere = (bandId: string) =>
  ({ bandId, hiredAt: { not: null }, hiredDate: { lt: todayDateOnly() } }) satisfies Prisma.ContactRequestWhereInput;

/**
 * Avaliações que valem: as enviadas pelo link do show (sem conta) e, das feitas por uma conta, só de conta ativa e enquanto houver na agenda um show com a banda que já
 * aconteceu. Tirar esse show da agenda esconde a avaliação (não apaga: ela volta se o show voltar).
 */
export const validReviewWhere = (bandId: string) =>
  ({
    bandId,
    OR: [
      { contractorId: null },
      { contractor: { disabledAt: null, requests: { some: playedRequestWhere(bandId) } } },
    ],
  }) satisfies Prisma.BandReviewWhereInput;

/** Média das notas de todos os contratantes. `null` = ninguém deu nota. */
export async function getBandRating(bandId: string): Promise<Rating | null> {
  const { _avg, _count } = await prisma.bandReview.aggregate({
    where: { ...validReviewWhere(bandId), stars: { not: null } },
    _avg: { stars: true },
    _count: { stars: true },
  });
  return _avg.stars === null ? null : { average: _avg.stars, count: _count.stars };
}

/** Todos os depoimentos de quem contratou, do mais novo ao mais antigo; `shown` = a banda escolheu mostrar no EPK. */
export async function listBandTestimonials(bandId: string) {
  const rows = await prisma.bandReview.findMany({
    where: { ...validReviewWhere(bandId), quote: { not: null } },
    orderBy: [{ testimonialSentAt: "desc" }],
    select: { id: true, quote: true, author: true, role: true, testimonialStatus: true, testimonialSentAt: true },
  });
  return rows.map(({ quote, author, testimonialStatus, testimonialSentAt, ...r }) => ({
    ...r,
    quote: quote ?? "",
    author: author ?? "",
    shown: testimonialStatus === "ACCEPTED",
    sentAt: testimonialSentAt ?? new Date(0),
  }));
}

/** Bandas com show contratado pela conta, com a avaliação que ela deixou. */
export async function listHiredBands(contractorId: string) {
  const [requests, reviews] = await Promise.all([
    prisma.contactRequest.findMany({
      where: { contractorId, hiredAt: { not: null }, hiredDate: { not: null } },
      select: { bandId: true, bandName: true, band: { select: { name: true } }, hiredDate: true, venueName: true },
      orderBy: { hiredDate: "desc" },
    }),
    prisma.bandReview.findMany({
      where: { contractorId },
      select: { bandId: true, stars: true, quote: true, role: true, testimonialStatus: true },
    }),
  ]);
  const ids = [...new Set(requests.flatMap((r) => (r.bandId ? [r.bandId] : [])))];
  // Só a banda que ainda está na busca mostra foto, cidade e página.
  const visible = ids.length
    ? await prisma.band.findMany({
        where: { id: { in: ids }, ...visibleBandWhere },
        select: { id: true, ...bandCardSelect() },
      })
    : [];
  return groupHiredBands(
    requests.map((r) => ({ bandId: r.bandId, bandName: r.band?.name ?? r.bandName, hiredDate: r.hiredDate! })),
    todayDateOnly(),
  ).map((band) => {
    const row = visible.find((v) => v.id === band.bandId);
    const review = reviews.find((r) => r.bandId === band.bandId);
    return {
      ...band,
      card: row ? toBandCard(row, bandImageUrls) : null,
      review: (band.last && review) || null,
      /** Dia em que a avaliação abre; `null` = já pode avaliar. */
      reviewOpensOn: reviewOpensOn(band),
      /** Sugestão de assinatura: a casa do show mais recente. */
      venueName: requests.find((r) => r.bandId === band.bandId && r.venueName)?.venueName ?? null,
    };
  });
}
