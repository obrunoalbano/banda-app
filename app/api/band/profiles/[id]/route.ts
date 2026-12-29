import { NextResponse } from "next/server";
import { isUniqueViolation, jsonError, parseBody, withBand } from "@/lib/api";
import { PROFILE_NAME_TAKEN } from "@/lib/band-profiles";
import { profileDeleteBlock } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { bandProfileSchema } from "@/lib/validations";

/** Altera nome/níveis. Vale na hora para todos os integrantes com este perfil (próximo request). */
export const PATCH = withBand<{ id: string }>(async (request, { bandId, params: { id } }) => {
  const parsed = await parseBody(request, bandProfileSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const { count } = await prisma.bandProfile.updateMany({ where: { id, bandId }, data: parsed.data });
    if (count === 0) return jsonError(404, "Perfil não encontrado");
  } catch (error) {
    if (isUniqueViolation(error)) return jsonError(409, PROFILE_NAME_TAKEN);
    throw error;
  }
  return NextResponse.json({ id });
}, "admin", { pro: "Criar e alterar perfis de acesso" });

/** Remove um perfil SEM uso, também no Grátis (integrantes e link de convite precisam trocar de acesso antes). */
export const DELETE = withBand<{ id: string }>(async (_request, { bandId, params: { id } }) => {
  const profile = await prisma.bandProfile.findFirst({
    where: { id, bandId },
    select: { _count: { select: { members: true, inviteLinkOf: true } } },
  });
  if (!profile) return jsonError(404, "Perfil não encontrado");
  const blocked = profileDeleteBlock(profile._count.members, profile._count.inviteLinkOf);
  if (blocked) return jsonError(409, blocked);
  await prisma.bandProfile.deleteMany({ where: { id, bandId } });
  return NextResponse.json({ id });
}, "admin");
