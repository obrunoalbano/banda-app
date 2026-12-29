import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { FREE_LIMITS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { freePlanSchema } from "@/lib/validations";

/** Fim do Pro: a banda continua no Grátis e escolhe os repertórios que seguem editáveis. */
export const POST = withBand(async (request, { bandId, plan }) => {
  const parsed = await parseBody(request, freePlanSchema);
  if (!parsed.ok) return parsed.response;
  if (plan.isPro) return jsonError(409, "O Pro da banda ainda está valendo.");
  // Escolha feita uma vez por fim do Pro: trocar toda hora seria o mesmo que não ter limite.
  if (!plan.choicePending) return jsonError(409, "A banda já escolheu continuar no Grátis.");

  const ids = [...new Set(parsed.data.repertoireIds)];
  const [total, own] = await Promise.all([
    prisma.repertoire.count({ where: { bandId } }),
    prisma.repertoire.count({ where: { bandId, id: { in: ids } } }),
  ]);
  if (own !== ids.length) return jsonError(400, "Um dos repertórios não existe mais. Atualize a página.");
  if (total > FREE_LIMITS.repertoires && ids.length !== FREE_LIMITS.repertoires) {
    return jsonError(400, `Escolha ${FREE_LIMITS.repertoires} repertórios.`);
  }
  await prisma.band.update({ where: { id: bandId }, data: { freeAcceptedAt: new Date(), freeRepertoireIds: ids } });
  return NextResponse.json({ ok: true });
}, "admin");
