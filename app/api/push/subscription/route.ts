import { NextResponse } from "next/server";
import { jsonError, parseBody, withUser } from "@/lib/api";
import { PUSH_COOKIE, pushCookieOptions } from "@/lib/notification-query";
import { prisma } from "@/lib/prisma";
import { pushPublicKey } from "@/lib/push";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { pushSubscriptionSchema, pushUnsubscribeSchema } from "@/lib/validations";

/**
 * Ativa o push NESTE aparelho: grava a inscrição do navegador (PushManager.subscribe).
 * O endpoint é único: se outra conta já usou este navegador, a inscrição passa para quem está logado.
 */
export const POST = withUser(async (request, { userId }) => {
  if (!pushPublicKey()) return jsonError(503, "Notificações no aparelho ainda não estão disponíveis.");
  const limited = rateLimit(`push:${userId}`, RATE_LIMITS.pushSubscribe);
  if (!limited.ok) return jsonError(429, "Muitas tentativas. Tente de novo em alguns minutos.");
  const parsed = await parseBody(request, pushSubscriptionSchema);
  if (!parsed.ok) return parsed.response;
  const { endpoint, keys } = parsed.data;
  const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;
  const subscription = await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent },
    update: { userId, p256dh: keys.p256dh, auth: keys.auth, userAgent },
    select: { id: true },
  });
  const response = NextResponse.json({ ok: true }, { status: 201 });
  response.cookies.set(PUSH_COOKIE, subscription.id, pushCookieOptions);
  return response;
});

/** Desativa o push neste aparelho. */
export const DELETE = withUser(async (request, { userId }) => {
  const parsed = await parseBody(request, pushUnsubscribeSchema);
  if (!parsed.ok) return parsed.response;
  await prisma.pushSubscription.deleteMany({ where: { endpoint: parsed.data.endpoint, userId } });
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(PUSH_COOKIE);
  return response;
});
