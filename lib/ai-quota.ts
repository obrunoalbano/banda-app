import "server-only";
import { prisma } from "@/lib/prisma";
import { OUTREACH_LIMITS } from "@/lib/outreach";
import { todayDateOnly } from "@/lib/shows";

/**
 * Cota diária de IA por banda (dia no fuso de Brasília). Fica no banco porque a cota
 * gratuita da IA é uma só para o app e o `rateLimit` em memória não vale entre instâncias. Reserva ANTES de gerar, com uma
 * escrita condicional: pedidos simultâneos não passam do limite.
 */
export async function takeAiGeneration(bandId: string): Promise<{ ok: true; day: Date } | { ok: false; reason: "banda" | "app" }> {
  const day = todayDateOnly();
  // Limite geral aproximado: pedidos simultâneos podem passar por pouco, e aí o próprio Gemini recusa.
  const total = await prisma.aiUsage.aggregate({ where: { day }, _sum: { count: true } });
  if ((total._sum.count ?? 0) >= OUTREACH_LIMITS.aiPerDayApp) return { ok: false, reason: "app" };
  await prisma.aiUsage.createMany({ data: { bandId, day }, skipDuplicates: true });
  const { count } = await prisma.aiUsage.updateMany({
    where: { bandId, day, count: { lt: OUTREACH_LIMITS.aiPerDay } },
    data: { count: { increment: 1 } },
  });
  return count === 1 ? { ok: true, day } : { ok: false, reason: "banda" };
}

/** Devolve a geração quando a IA falhou (a banda não recebeu nada). */
export async function refundAiGeneration(bandId: string, day: Date) {
  await prisma.aiUsage.updateMany({ where: { bandId, day, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}
