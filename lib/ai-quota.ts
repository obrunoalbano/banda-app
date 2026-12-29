import "server-only";
import { prisma } from "@/lib/prisma";
import { OUTREACH_LIMITS } from "@/lib/outreach";
import { FREE_LIMITS, weekStart, type BandPlan } from "@/lib/plans";
import { todayDateOnly } from "@/lib/shows";

/**
 * Cota diária de IA por banda (dia no fuso de Brasília). Fica no banco porque a cota
 * gratuita da IA é uma só para o app e o `rateLimit` em memória não vale entre instâncias. Reserva ANTES de gerar, com uma
 * escrita condicional: pedidos simultâneos não passam do limite.
 * No plano Grátis a cota é por semana (segunda a domingo).
 */
export async function takeAiGeneration(
  bandId: string,
  plan: Pick<BandPlan, "isPro">,
): Promise<{ ok: true; day: Date } | { ok: false; reason: "banda" | "semana" | "app" }> {
  const day = todayDateOnly();
  // Limite geral aproximado: pedidos simultâneos podem passar por pouco, e aí o próprio Gemini recusa.
  const total = await prisma.aiUsage.aggregate({ where: { day }, _sum: { count: true } });
  if ((total._sum.count ?? 0) >= OUTREACH_LIMITS.aiPerDayApp) return { ok: false, reason: "app" };
  await prisma.aiUsage.createMany({ data: { bandId, day }, skipDuplicates: true });
  const { count } = await prisma.aiUsage.updateMany({
    where: { bandId, day, count: { lt: OUTREACH_LIMITS.aiPerDay } },
    data: { count: { increment: 1 } },
  });
  if (count !== 1) return { ok: false, reason: "banda" };
  if (!plan.isPro && (await aiUsedThisWeek(bandId, day)) > FREE_LIMITS.aiPerWeek) {
    // A reserva já conta na soma: passou do limite, devolve.
    await refundAiGeneration(bandId, day);
    return { ok: false, reason: "semana" };
  }
  return { ok: true, day };
}

/** Gerações da banda na semana de `day` (data pura). */
export async function aiUsedThisWeek(bandId: string, day: Date = todayDateOnly()): Promise<number> {
  const { _sum } = await prisma.aiUsage.aggregate({
    where: { bandId, day: { gte: weekStart(day), lte: day } },
    _sum: { count: true },
  });
  return _sum.count ?? 0;
}

/** Devolve a geração quando a IA falhou (a banda não recebeu nada). */
export async function refundAiGeneration(bandId: string, day: Date) {
  await prisma.aiUsage.updateMany({ where: { bandId, day, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}
