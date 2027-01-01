import "server-only";
import { generateVerifyToken, verifyEmail, verifyUrl } from "@/lib/contractor-account";
import { sendEmail } from "@/lib/email";
import { emailLinkBaseUrl } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";

/** Gera um link novo (o anterior deixa de valer) e envia. `false` = o email não saiu. */
export async function sendContractorVerification(
  request: Request,
  contractor: { id: string; name: string; email: string },
): Promise<boolean> {
  const baseUrl = emailLinkBaseUrl(request.url);
  if (!baseUrl) {
    console.error("[contratante] NEXT_PUBLIC_APP_URL ausente — link de confirmação não enviado.");
    return false;
  }
  const { token, data } = generateVerifyToken();
  await prisma.contractor.update({ where: { id: contractor.id }, data });
  return sendEmail({ to: contractor.email, ...verifyEmail({ name: contractor.name, url: verifyUrl(baseUrl, token) }) });
}
