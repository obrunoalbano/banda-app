import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { OUTREACH_LIMITS } from "@/lib/outreach";
import { FREE_LIMITS, OUTREACH_LIMIT_ERROR } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { outreachSchema } from "@/lib/validations";

/** Nova mensagem de abordagem. */
export const POST = withBand(async (request, { bandId, plan }) => {
  const parsed = await parseBody(request, outreachSchema);
  if (!parsed.ok) return parsed.response;
  const total = await prisma.outreachMessage.count({ where: { bandId } });
  if (!plan.isPro && total >= FREE_LIMITS.outreachMessages) return jsonError(403, OUTREACH_LIMIT_ERROR);
  if (total >= OUTREACH_LIMITS.perBand) {
    return jsonError(409, `A banda já tem ${OUTREACH_LIMITS.perBand} abordagens. Remova uma para criar outra.`);
  }
  const created = await prisma.outreachMessage.create({ data: { ...parsed.data, bandId }, select: { id: true } });
  return NextResponse.json(created, { status: 201 });
}, "marketing");
