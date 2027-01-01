import { NextResponse } from "next/server";
import { jsonError, parseBody, tooManyRequests } from "@/lib/api";
import { sendEmail } from "@/lib/email";
import {
  emailLinkBaseUrl,
  generatePasswordResetToken,
  hashPasswordResetToken,
  passwordResetEmail,
  passwordResetUrl,
} from "@/lib/password-reset";
import { passwordChange } from "@/lib/passwords";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/validations";

/*
 * "Esqueci minha senha" das contas com login por email: usuário do app e contratante. Cada rota diz onde a
 * conta está; as regras (resposta igual exista ou não a conta, limites, token de uso único) ficam aqui.
 */

const WAIT = "Muitas tentativas. Aguarde alguns minutos e tente novamente.";

type Account = { id: string; name: string; email: string; disabledAt: Date | null };

export async function handleForgotPassword(
  request: Request,
  {
    scope,
    page,
    find,
    saveToken,
  }: {
    /** Prefixo dos limites: uma área não gasta o limite da outra. */
    scope: string;
    /** Página do link enviado. */
    page: string;
    find: (email: string) => Promise<Account | null>;
    saveToken: (
      id: string,
      data: { passwordResetTokenHash: string; passwordResetExpiresAt: Date },
    ) => Promise<unknown>;
  },
) {
  const byIp = rateLimit(`${scope}:${clientIp(request)}`, RATE_LIMITS.forgotPasswordIp);
  if (!byIp.ok) return tooManyRequests(byIp.retryAfterSeconds, WAIT);

  const parsed = await parseBody(request, forgotPasswordSchema);
  if (!parsed.ok) return parsed.response;
  const { email } = parsed.data;

  const byEmail = rateLimit(`${scope}-email:${email}`, RATE_LIMITS.forgotPasswordEmail);
  if (!byEmail.ok) return tooManyRequests(byEmail.retryAfterSeconds, WAIT);

  const baseUrl = emailLinkBaseUrl(request.url);
  if (!baseUrl) {
    console.error("[password-reset] NEXT_PUBLIC_APP_URL/VERCEL_PROJECT_PRODUCTION_URL ausentes — link de redefinição não enviado.");
    return NextResponse.json({ ok: true });
  }

  const account = await find(email);
  if (account && !account.disabledAt) {
    const { token, hash, expiresAt } = generatePasswordResetToken();
    await saveToken(account.id, { passwordResetTokenHash: hash, passwordResetExpiresAt: expiresAt });
    await sendEmail({
      to: account.email,
      ...passwordResetEmail({ name: account.name, url: passwordResetUrl(baseUrl, token, page) }),
    });
  }
  return NextResponse.json({ ok: true });
}

/** Conta ativa com este token, ainda no prazo (use na mesma query que grava a senha). */
export const validResetToken = (tokenHash: string) => ({
  passwordResetTokenHash: tokenHash,
  passwordResetExpiresAt: { gt: new Date() },
  disabledAt: null,
});

export async function handleResetPassword(
  request: Request,
  {
    scope,
    save,
  }: {
    scope: string;
    /** Grava a senha e consome o token. `false` = token inválido, vencido ou conta desativada. */
    save: (
      tokenHash: string,
      data: {
        passwordHash: string;
        sessionStamp: string;
        passwordResetTokenHash: null;
        passwordResetExpiresAt: null;
      },
    ) => Promise<boolean>;
  },
) {
  const limited = rateLimit(`${scope}:${clientIp(request)}`, RATE_LIMITS.resetPassword);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds, WAIT);

  const parsed = await parseBody(request, resetPasswordSchema);
  if (!parsed.ok) return parsed.response;

  const saved = await save(hashPasswordResetToken(parsed.data.token), {
    ...(await passwordChange(parsed.data.newPassword)),
    passwordResetTokenHash: null,
    passwordResetExpiresAt: null,
  });
  return saved ? NextResponse.json({ ok: true }) : jsonError(400, "Este link é inválido ou expirou. Peça um novo.");
}
