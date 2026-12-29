import { NextResponse } from "next/server";
import { jsonError, parseBody, withAdmin } from "@/lib/api";
import { formatDateOnly } from "@/lib/format";
import { PLAN_SELECT } from "@/lib/plan-query";
import { resolvePlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { parseDateOnly, todayDateOnly } from "@/lib/shows";
import { adminBandPlanSchema } from "@/lib/validations";

/** Plano da banda pelo painel: libera o Pro até uma data, tira a assinatura ou dispensa o pedido. */
export const PATCH = withAdmin<{ id: string }>(async (request, { params: { id } }) => {
  const parsed = await parseBody(request, adminBandPlanSchema);
  if (!parsed.ok) return parsed.response;
  const band = await prisma.band.findUnique({ where: { id }, select: PLAN_SELECT });
  if (!band) return jsonError(404, "Banda não encontrada");

  const clearRequest = { proRequestedAt: null, proRequestedCycle: null };
  if ("dismissRequest" in parsed.data) {
    await prisma.band.update({ where: { id }, data: clearRequest });
    return NextResponse.json({ id });
  }

  if (parsed.data.proUntil === null) {
    await prisma.band.update({ where: { id }, data: { proUntil: null } });
    return NextResponse.json({ id });
  }
  const proUntil = parseDateOnly(parsed.data.proUntil);
  if (!proUntil) return jsonError(400, "Data inválida");
  const today = todayDateOnly();
  if (proUntil < today) return jsonError(400, "Escolha uma data a partir de hoje.");
  // Antes do fim do teste a assinatura não mudaria nada (e a banda pagaria por dias que já tem).
  const trial = resolvePlan({ ...band, proUntil: null, subscription: null }, today);
  if (trial.isPro && proUntil < trial.lastDay) {
    return jsonError(400, `O teste desta banda vai até ${formatDateOnly(trial.lastDay)}. Escolha uma data depois.`);
  }
  await prisma.band.update({ where: { id }, data: { proUntil, ...clearRequest } });
  return NextResponse.json({ id });
});
