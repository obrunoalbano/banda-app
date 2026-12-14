import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { payoutEntriesData } from "@/lib/finance";
import { showLabel } from "@/lib/finance-query";
import { cacheSplit } from "@/lib/lineup";
import { prisma } from "@/lib/prisma";
import { todayDateOnly } from "@/lib/shows";
import { z } from "zod";

const payoutSchema = z.object({ lineupMemberId: z.string().trim().min(1).max(40) });

/**
 * Registra o pagamento do repasse de UM integrante neste show: lançamento de despesa (categoria
 * INTEGRANTES, pago hoje) com o valor da divisão atual. Se já existe um lançamento pendente do
 * integrante neste show, só marca como pago. Pago = 409 (corrigir pelo lançamento).
 */
export const POST = withBand<{ id: string }>(async (request, { bandId, params: { id } }) => {
  const parsed = await parseBody(request, payoutSchema);
  if (!parsed.ok) return parsed.response;
  const { lineupMemberId } = parsed.data;

  const [show, lineup, existing] = await Promise.all([
    prisma.show.findFirst({
      where: { id, bandId },
      select: {
        id: true,
        date: true,
        cacheCents: true,
        cancelledAt: true,
        splitExcludedIds: true,
        privateCity: true,
        venue: { select: { name: true } },
      },
    }),
    // Formação inteira: a parte de quem não tocou é redistribuída entre quem tocou (cacheSplit).
    prisma.lineupMember.findMany({
      where: { bandId },
      select: { id: true, name: true, cacheShareType: true, cachePercentBps: true, cacheFixedCents: true },
    }),
    prisma.financeEntry.findFirst({
      where: { bandId, showId: id, lineupMemberId, category: "INTEGRANTES" },
      select: { id: true, paidAt: true },
    }),
  ]);
  const member = lineup.find((m) => m.id === lineupMemberId);
  if (!show) return jsonError(404, "Show não encontrado");
  if (!member) return jsonError(404, "Integrante não encontrado");
  if (show.cancelledAt || !show.cacheCents)
    return jsonError(400, "Show cancelado ou sem cachê: não há o que repassar.");
  if (show.splitExcludedIds.includes(member.id)) {
    return jsonError(400, `${member.name} está fora da divisão deste show. Inclua de novo para registrar o repasse.`);
  }
  if (existing?.paidAt) {
    return jsonError(409, `O repasse de ${member.name} neste show já foi pago. Para corrigir, altere o lançamento.`);
  }

  const today = todayDateOnly();
  if (existing) {
    await prisma.financeEntry.updateMany({ where: { id: existing.id, bandId }, data: { paidAt: today } });
    return NextResponse.json({ id: existing.id });
  }

  const [data] = payoutEntriesData(
    { id: show.id, date: show.date, label: showLabel(show) },
    cacheSplit(show.cacheCents, lineup, show.splitExcludedIds).rows.filter((r) => r.id === member.id),
    today,
  );
  if (!data) return jsonError(400, `${member.name} não tem parte do cachê definida (Minha banda → Dados da banda).`);
  const entry = await prisma.financeEntry.create({ data: { ...data, bandId }, select: { id: true } });
  return NextResponse.json(entry, { status: 201 });
}, "financeiro");
