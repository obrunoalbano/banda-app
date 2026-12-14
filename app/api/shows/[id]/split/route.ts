import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { toggleSplitExclusion } from "@/lib/lineup";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const splitSchema = z.object({
  lineupMemberId: z.string().trim().min(1).max(40),
  /** false = o integrante não fez este show (fica fora da divisão); true = volta para a divisão. */
  included: z.boolean(),
});

/**
 * Tira (ou devolve) um integrante da divisão do cachê DESTE show. Quem já tem repasse lançado no show
 * não pode sair (409): remova o lançamento antes.
 */
export const PATCH = withBand<{ id: string }>(async (request, { bandId, params: { id } }) => {
  const parsed = await parseBody(request, splitSchema);
  if (!parsed.ok) return parsed.response;
  const { lineupMemberId, included } = parsed.data;

  const [show, member, payout] = await Promise.all([
    prisma.show.findFirst({ where: { id, bandId }, select: { id: true, splitExcludedIds: true } }),
    prisma.lineupMember.findFirst({ where: { id: lineupMemberId, bandId }, select: { id: true, name: true } }),
    included
      ? Promise.resolve(null)
      : prisma.financeEntry.findFirst({
          where: { bandId, showId: id, lineupMemberId, category: "INTEGRANTES" },
          select: { id: true },
        }),
  ]);
  if (!show) return jsonError(404, "Show não encontrado");
  if (!member) return jsonError(404, "Integrante não encontrado");
  if (payout) {
    return jsonError(
      409,
      `${member.name} já tem repasse lançado neste show. Para tirar da divisão, remova o lançamento antes.`,
    );
  }

  const splitExcludedIds = toggleSplitExclusion(show.splitExcludedIds, lineupMemberId, included);
  await prisma.show.updateMany({ where: { id, bandId }, data: { splitExcludedIds } });
  return NextResponse.json({ id, splitExcludedIds });
}, "financeiro");
