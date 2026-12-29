import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { enabledOutreachIds } from "@/lib/plan-query";
import { OUTREACH_LOCKED_ERROR } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { outreachSchema } from "@/lib/validations";

type Params = { id: string };

export const PATCH = withBand<Params>(async (request, { bandId, plan, params: { id } }) => {
  const parsed = await parseBody(request, outreachSchema);
  if (!parsed.ok) return parsed.response;
  const enabled = await enabledOutreachIds(bandId, plan);
  if (enabled && !enabled.has(id) && (await prisma.outreachMessage.count({ where: { id, bandId } }))) {
    return jsonError(403, OUTREACH_LOCKED_ERROR);
  }
  const { count } = await prisma.outreachMessage.updateMany({ where: { id, bandId }, data: parsed.data });
  if (count === 0) return jsonError(404, "Abordagem não encontrada");
  return NextResponse.json({ id });
}, "marketing");

export const DELETE = withBand<Params>(async (_request, { bandId, params: { id } }) => {
  const { count } = await prisma.outreachMessage.deleteMany({ where: { id, bandId } });
  if (count === 0) return jsonError(404, "Abordagem não encontrada");
  return NextResponse.json({ id });
}, "marketing");
