import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { validReviewWhere } from "@/lib/review-query";
import { REVIEW_LIMITS } from "@/lib/reviews";
import { testimonialShowSchema } from "@/lib/validations";

/** Mostra ou tira do EPK o depoimento de quem contratou. O texto não muda e o depoimento nunca é apagado. */
export const PATCH = withBand<{ id: string }>(
  async (request, { bandId, params: { id } }) => {
    const parsed = await parseBody(request, testimonialShowSchema);
    if (!parsed.ok) return parsed.response;
    const { show, sentAt } = parsed.data;
    if (show) {
      const shown = await prisma.bandReview.count({
        where: { ...validReviewWhere(bandId), testimonialStatus: "ACCEPTED", id: { not: id } },
      });
      if (shown >= REVIEW_LIMITS.shown) {
        return jsonError(409, `O EPK mostra até ${REVIEW_LIMITS.shown} depoimentos de quem contratou. Tire um para mostrar este.`);
      }
    }
    const { count } = await prisma.bandReview.updateMany({
      // `testimonialSentAt`: a escolha vale para o texto que a banda leu.
      where: { id, bandId, quote: { not: null }, testimonialSentAt: new Date(sentAt) },
      data: { testimonialStatus: show ? "ACCEPTED" : "REFUSED", testimonialAnsweredAt: new Date() },
    });
    if (count === 0) return jsonError(409, "Este depoimento mudou ou foi apagado. Recarregue a página.");
    return NextResponse.json({ id });
  },
  "marketing",
  { pro: "A seção de depoimentos do EPK" },
);
