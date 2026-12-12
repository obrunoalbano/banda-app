import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { parseOptionalDateOnly } from "@/lib/shows";
import { bandCashSchema } from "@/lib/validations";

/** Saldo inicial do caixa (Financeiro → Visão geral). */
export const PATCH = withBand(async (request, { bandId }) => {
  const parsed = await parseBody(request, bandCashSchema);
  if (!parsed.ok) return parsed.response;
  const openingDate = parseOptionalDateOnly(parsed.data.openingDate);
  if (!openingDate.ok) return jsonError(400, "Data inválida");
  await prisma.band.update({
    where: { id: bandId },
    data: { cashOpeningCents: parsed.data.openingCents, cashOpeningDate: openingDate.value ?? null },
  });
  return NextResponse.json({ ok: true });
}, "financeiro");
