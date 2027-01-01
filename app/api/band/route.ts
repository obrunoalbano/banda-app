import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { whatsappHref } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { bandUpdateSchema } from "@/lib/validations";

/** Dados cadastrais da banda ativa (só administradores). */
export const PATCH = withBand(async (request, { bandId }) => {
  const parsed = await parseBody(request, bandUpdateSchema);
  if (!parsed.ok) return parsed.response;
  // Na busca de contratantes: sem cidade a banda não é encontrada; sem telefone, ninguém a chama.
  const current = await prisma.band.findUnique({
    where: { id: bandId },
    select: { city: true, phone: true, contractorSearch: true },
  });
  if (parsed.data.contractorSearch ?? current?.contractorSearch) {
    if (!(parsed.data.city ?? current?.city)) {
      return jsonError(400, "Informe a cidade da banda para aparecer na busca.");
    }
    if (!whatsappHref(parsed.data.phone ?? current?.phone)) {
      return jsonError(400, "Informe o telefone da banda com DDD para aparecer na busca.");
    }
  }
  const band = await prisma.band.update({
    where: { id: bandId },
    data: parsed.data,
    select: { id: true, name: true, responsible: true, phone: true, types: true },
  });
  return NextResponse.json(band);
}, "configuracoes");
