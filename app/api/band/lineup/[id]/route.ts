import { NextResponse } from "next/server";
import { isUniqueViolation, jsonError, parseBody, withBand } from "@/lib/api";
import { LINEUP_MEMBER_TAKEN, prepareLineupData } from "@/lib/lineup-query";
import { prisma } from "@/lib/prisma";
import { lineupMemberSchema } from "@/lib/validations";

export const PATCH = withBand<{ id: string }>(async (request, { bandId, access, params: { id } }) => {
  const parsed = await parseBody(request, lineupMemberSchema);
  if (!parsed.ok) return parsed.response;
  const prepared = await prepareLineupData(bandId, access, parsed.data, id);
  if (!prepared.ok) return jsonError(prepared.status, prepared.error);
  try {
    const { count } = await prisma.lineupMember.updateMany({ where: { id, bandId }, data: prepared.data });
    if (count === 0) return jsonError(404, "Integrante não encontrado");
  } catch (error) {
    if (isUniqueViolation(error)) return jsonError(409, LINEUP_MEMBER_TAKEN);
    throw error;
  }
  return NextResponse.json({ id });
}, "configuracoes");

/** Tira o integrante da formação (o usuário vinculado, se houver, continua com acesso ao app). */
export const DELETE = withBand<{ id: string }>(async (_request, { bandId, params: { id } }) => {
  const { count } = await prisma.lineupMember.deleteMany({ where: { id, bandId } });
  if (count === 0) return jsonError(404, "Integrante não encontrado");
  return NextResponse.json({ id });
}, "configuracoes");
