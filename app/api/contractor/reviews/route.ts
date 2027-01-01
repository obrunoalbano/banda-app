import { NextResponse, after } from "next/server";
import { jsonError, parseBody, tooManyRequests, withContractor } from "@/lib/api";
import { testimonialReceived } from "@/lib/notifications";
import { notifyBand } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { playedRequestWhere } from "@/lib/review-query";
import { testimonialChanged } from "@/lib/reviews";
import { todayDateOnly, toDateOnlyString } from "@/lib/shows";
import { bandReviewSchema } from "@/lib/validations";

/** Salva a avaliação de uma banda contratada (nota e depoimento), só depois do show. Os dois vazios = apaga. */
export const PATCH = withContractor(async (request, { contractorId }) => {
  const parsed = await parseBody(request, bandReviewSchema);
  if (!parsed.ok) return parsed.response;
  const { bandId, stars, quote } = parsed.data;
  const role = quote ? parsed.data.role : null;

  const limited = rateLimit(`contractor-review:${contractorId}`, RATE_LIMITS.contractorReview);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds, "Muitas alterações em pouco tempo. Tente mais tarde.");

  const key = { contractorId_bandId: { contractorId, bandId } };
  if (stars === null && !quote) {
    await prisma.bandReview.deleteMany({ where: { contractorId, bandId } });
    return NextResponse.json({ ok: true });
  }

  const hired = await prisma.contactRequest.findFirst({
    where: { contractorId, ...playedRequestWhere(bandId) },
    select: { contractor: { select: { name: true } } },
  });
  if (!hired) return jsonError(409, "Só dá para avaliar depois do show, a partir do dia seguinte.");

  const before = await prisma.bandReview.findUnique({
    where: key,
    select: { quote: true, role: true, testimonialStatus: true },
  });
  const changed = testimonialChanged(before, { quote, role });
  const author = hired.contractor.name;
  const data = {
    stars,
    ...(changed && {
      quote,
      role,
      author: quote ? author : null,
      testimonialStatus: quote ? ("PENDING" as const) : null,
      testimonialSentAt: quote ? new Date() : null,
      testimonialAnsweredAt: null,
    }),
  };
  await prisma.bandReview.upsert({ where: key, create: { contractorId, bandId, ...data }, update: data });
  // Corrigir um texto que a banda ainda não respondeu não gera outro aviso.
  if (changed && quote && before?.testimonialStatus !== "PENDING") {
    // No máximo um aviso por dia de cada contratante: apagar e reenviar não enche a central da banda.
    const dedupeKey = `testimonial:${bandId}:${contractorId}:${toDateOnlyString(todayDateOnly())}`;
    after(() => notifyBand(bandId, testimonialReceived(author), { dedupeKey }));
  }
  return NextResponse.json({ ok: true });
});
