import { randomBytes } from "node:crypto";
import { PRODUCT_NAME } from "@/components/ui/Brand";
import { escapeHtml } from "@/lib/email";
import { hashPasswordResetToken } from "@/lib/password-reset";

/**
 * Confirmação do email do contratante: token de 256 bits no link, só o SHA-256 no banco, uso único.
 * Abrir o link (e tocar em "Confirmar e entrar") confirma o email e já entra — auth.ts.
 */

export const VERIFY_TTL_MS = 24 * 60 * 60_000;
export const VERIFY_TTL_LABEL = "24 horas";
export const CONTRACTOR_VERIFY_PAGE = "/contratante/confirmar";
export const CONTRACTOR_RESET_PAGE = "/contratante/redefinir-senha";

export function generateVerifyToken(now: number = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    data: { verifyTokenHash: hashPasswordResetToken(token), verifyExpiresAt: new Date(now + VERIFY_TTL_MS) },
  };
}

export function verifyUrl(baseUrl: string, token: string): string {
  return `${baseUrl}${CONTRACTOR_VERIFY_PAGE}?token=${encodeURIComponent(token)}`;
}

export function verifyEmail({ name, url }: { name: string; url: string }) {
  const intro = `Falta confirmar seu email para buscar bandas no ${PRODUCT_NAME}.`;
  const expiry = `O link vale por ${VERIFY_TTL_LABEL} e só pode ser usado uma vez.`;
  const ignore = "Se você não criou esta conta, ignore este email: ela não entra sem a confirmação.";
  return {
    subject: `Confirme seu email — ${PRODUCT_NAME}`,
    text: [`Olá, ${name}!`, "", intro, "Abra o link abaixo:", "", url, "", expiry, ignore].join("\n"),
    html: `<p>Olá, ${escapeHtml(name)}!</p>
<p>${intro}</p>
<p><a href="${escapeHtml(url)}">Confirmar meu email</a></p>
<p>${expiry}</p>
<p>${ignore}</p>`,
  };
}
