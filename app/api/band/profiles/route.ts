import { NextResponse } from "next/server";
import { isUniqueViolation, jsonError, parseBody, withBand } from "@/lib/api";
import { PROFILE_NAME_TAKEN } from "@/lib/band-profiles";
import { prisma } from "@/lib/prisma";
import { bandProfileSchema } from "@/lib/validations";

/** Administrador cria um perfil de acesso (nível por módulo). */
export const POST = withBand(async (request, { bandId }) => {
  const parsed = await parseBody(request, bandProfileSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const profile = await prisma.bandProfile.create({ data: { bandId, ...parsed.data }, select: { id: true } });
    return NextResponse.json(profile, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) return jsonError(409, PROFILE_NAME_TAKEN);
    throw error;
  }
}, "admin", { pro: "Criar e alterar perfis de acesso" });
