import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Link que a banda envia para o contratante avaliar um show: `/avaliar/<id do show>.<assinatura>`.
 * A assinatura (HMAC-SHA256 com AUTH_SECRET) impede montar o link de um show alheio. Nada é gravado: o
 * link é sempre o mesmo para o show e aceita uma avaliação só (`BandReview.showId` é único).
 */

export const SHOW_REVIEW_PAGE = "/avaliar";

function sign(showId: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET não definido");
  return createHmac("sha256", secret).update(`show-review:${showId}`).digest("base64url");
}

export const showReviewToken = (showId: string) => `${showId}.${sign(showId)}`;

export const showReviewUrl = (baseUrl: string, showId: string) =>
  `${baseUrl}${SHOW_REVIEW_PAGE}/${showReviewToken(showId)}`;

/** Id do show se a assinatura confere; `null` caso contrário (sem consultar o banco). */
export function parseShowReviewToken(token: string): string | null {
  const [showId, signature, ...rest] = token.length > 200 ? [] : token.split(".");
  if (!showId || !signature || rest.length || !/^[A-Za-z0-9_-]{1,64}$/.test(showId)) return null;
  const expected = Buffer.from(sign(showId));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received) ? showId : null;
}
