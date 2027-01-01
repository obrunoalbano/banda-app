import { NextResponse } from "next/server";
import { isUniqueViolation, jsonError, parseBody, tooManyRequests } from "@/lib/api";
import { sendContractorVerification } from "@/lib/contractor-verify";
import { hashPassword } from "@/lib/passwords";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { contractorRegisterSchema } from "@/lib/validations";

const EMAIL_TAKEN = "Este email já está cadastrado. Entre com ele (ou use “Esqueci minha senha”).";

/**
 * PÚBLICO — cadastro do contratante. A conta só entra depois de confirmar o email; enquanto não confirma,
 * cadastrar de novo com o mesmo email troca os dados e envia outro link.
 */
export async function POST(request: Request) {
  const limited = rateLimit(`contractor-register:${clientIp(request)}`, RATE_LIMITS.register);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds);

  const parsed = await parseBody(request, contractorRegisterSchema);
  if (!parsed.ok) return parsed.response;
  const { name, email, phone, state, city, password } = parsed.data;
  const data = { name, email, phone, state, city };

  const existing = await prisma.contractor.findUnique({
    where: { email: data.email },
    select: { emailVerifiedAt: true, disabledAt: true },
  });
  if (existing?.emailVerifiedAt || existing?.disabledAt) return jsonError(409, EMAIL_TAKEN);

  const byEmail = rateLimit(`contractor-verify-email:${data.email}`, RATE_LIMITS.contractorVerifyEmail);
  if (!byEmail.ok) return tooManyRequests(byEmail.retryAfterSeconds);

  const account = { ...data, passwordHash: await hashPassword(password), termsAcceptedAt: new Date() };
  const select = { id: true, name: true, email: true };
  let contractor: { id: string; name: string; email: string };
  try {
    contractor = existing
      ? // `emailVerifiedAt: null`: se a pessoa confirmou neste meio-tempo, não troca a senha dela.
        await prisma.contractor.update({ where: { email: data.email, emailVerifiedAt: null }, data: account, select })
      : await prisma.contractor.create({ data: account, select });
  } catch (error) {
    if (isUniqueViolation(error) || (error as { code?: string }).code === "P2025") return jsonError(409, EMAIL_TAKEN);
    throw error;
  }

  if (!(await sendContractorVerification(request, contractor))) {
    return jsonError(503, "Não foi possível enviar o email de confirmação agora. Tente de novo em alguns minutos.");
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
