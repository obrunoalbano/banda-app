import { NextResponse } from "next/server";
import { jsonError, parseBody } from "@/lib/api";
import { hashPasswordResetToken } from "@/lib/password-reset";
import { passwordChange } from "@/lib/passwords";
import { removePushSubscriptions } from "@/lib/notification-query";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { resetPasswordSchema } from "@/lib/validations";

/** PÚBLICO — define a nova senha do usuário com o token do email (uso único). */
export async function POST(request: Request) {
  const limited = rateLimit(`reset-password:${clientIp(request)}`, RATE_LIMITS.resetPassword);
  if (!limited.ok) {
    return jsonError(429, "Muitas tentativas. Aguarde alguns minutos e tente novamente.", {
      headers: { "Retry-After": String(limited.retryAfterSeconds) },
    });
  }

  const parsed = await parseBody(request, resetPasswordSchema);
  if (!parsed.ok) return parsed.response;

  const tokenHash = hashPasswordResetToken(parsed.data.token);
  const owner = await prisma.user.findFirst({ where: { passwordResetTokenHash: tokenHash }, select: { id: true } });
  // Uma query só: confere token, validade e conta ativa, troca a senha e consome o token.
  const { count } = await prisma.user.updateMany({
    where: {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { gt: new Date() },
      disabledAt: null,
    },
    data: {
      ...(await passwordChange(parsed.data.newPassword)),
      mustChangePassword: false,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
    },
  });
  if (count === 0) return jsonError(400, "Este link é inválido ou expirou. Peça um novo.");
  if (owner) await removePushSubscriptions(owner.id);
  return NextResponse.json({ ok: true });
}
