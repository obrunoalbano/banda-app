import { NextResponse } from "next/server";
import { parseBody, tooManyRequests } from "@/lib/api";
import { sendContractorVerification } from "@/lib/contractor-verify";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { forgotPasswordSchema } from "@/lib/validations";

/** PÚBLICO — envia de novo o link de confirmação. Resposta igual exista ou não a conta. */
export async function POST(request: Request) {
  const byIp = rateLimit(`contractor-verify-ip:${clientIp(request)}`, RATE_LIMITS.forgotPasswordIp);
  if (!byIp.ok) return tooManyRequests(byIp.retryAfterSeconds);

  const parsed = await parseBody(request, forgotPasswordSchema);
  if (!parsed.ok) return parsed.response;
  const { email } = parsed.data;
  const byEmail = rateLimit(`contractor-verify-email:${email}`, RATE_LIMITS.contractorVerifyEmail);
  if (!byEmail.ok) return tooManyRequests(byEmail.retryAfterSeconds);

  const contractor = await prisma.contractor.findFirst({
    where: { email, emailVerifiedAt: null, disabledAt: null },
    select: { id: true, name: true, email: true },
  });
  if (contractor) await sendContractorVerification(request, contractor);
  return NextResponse.json({ ok: true });
}
