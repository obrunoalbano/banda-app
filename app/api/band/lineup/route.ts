import { NextResponse } from "next/server";
import { isUniqueViolation, jsonError, parseBody, withBand } from "@/lib/api";
import { LINEUP_MEMBER_TAKEN, prepareLineupData } from "@/lib/lineup-query";
import { prisma } from "@/lib/prisma";
import { lineupMemberSchema } from "@/lib/validations";

/** Adiciona um integrante à formação (Dados da banda). Parte do cachê só com Financeiro = Editar. */
export const POST = withBand(async (request, { bandId, access }) => {
  const parsed = await parseBody(request, lineupMemberSchema);
  if (!parsed.ok) return parsed.response;
  const prepared = await prepareLineupData(bandId, access, parsed.data);
  if (!prepared.ok) return jsonError(prepared.status, prepared.error);
  try {
    const member = await prisma.lineupMember.create({ data: { bandId, ...prepared.data }, select: { id: true } });
    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) return jsonError(409, LINEUP_MEMBER_TAKEN);
    throw error;
  }
}, "configuracoes");
