import { NextResponse, after } from "next/server";
import { isUniqueViolation, jsonError, parseBody, tooManyRequests } from "@/lib/api";
import { testimonialReceived } from "@/lib/notifications";
import { notifyBand } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { findShowToReview } from "@/lib/show-review-query";
import { showHasStarted } from "@/lib/shows";
import { showReviewSchema } from "@/lib/validations";

/** PÚBLICO — avaliação de um show pelo link que a banda enviou. Uma por show, sem alterar depois. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const limited = rateLimit(`show-review:${clientIp(request)}`, RATE_LIMITS.showReview);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds);
  const show = await findShowToReview((await params).token);
  if (!show) return jsonError(404, "Link inválido. Peça um novo à banda.");
  if (!showHasStarted(show)) return jsonError(409, "Só dá para avaliar depois do show.");
  const parsed = await parseBody(request, showReviewSchema);
  if (!parsed.ok) return parsed.response;
  const { stars, quote, author, role } = parsed.data;
  try {
    await prisma.bandReview.create({
      data: {
        bandId: show.bandId,
        showId: show.id,
        stars,
        // Sem depoimento, nome e casa não servem para nada: não guarda.
        ...(quote && { quote, author, role, testimonialStatus: "PENDING", testimonialSentAt: new Date() }),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return jsonError(409, "Este show já foi avaliado.");
    throw error;
  }
  if (quote && author) after(() => notifyBand(show.bandId, testimonialReceived(author)));
  return NextResponse.json({ ok: true }, { status: 201 });
}
