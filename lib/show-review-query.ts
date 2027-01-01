import "server-only";
import { prisma } from "@/lib/prisma";
import { parseShowReviewToken } from "@/lib/show-review-link";

/** Show do link de avaliação. `null` = link inválido, show apagado ou cancelado, ou banda desativada. */
export async function findShowToReview(token: string) {
  const id = parseShowReviewToken(token);
  if (!id) return null;
  return prisma.show.findFirst({
    where: { id, cancelledAt: null, band: { disabledAt: null } },
    select: {
      id: true,
      bandId: true,
      date: true,
      time: true,
      cancelledAt: true,
      privateCity: true,
      privateState: true,
      band: { select: { name: true } },
      venue: { select: { name: true } },
      review: { select: { id: true } },
    },
  });
}
