import { cashWindowFilter, summarizeCash } from "@/lib/finance";
import { formatDateOnly } from "@/lib/format";
import { pendingPayouts } from "@/lib/lineup";
import { listLineup } from "@/lib/lineup-query";
import { prisma } from "@/lib/prisma";

/**
 * Consultas do Financeiro (Server Components e exportação). Sempre filtradas por banda.
 */

/** Anos com shows ou lançamentos + o ano atual (desc) — opções do filtro de período. */
export async function financeYears(bandId: string, currentYear: number): Promise<number[]> {
  const rows = await prisma.$queryRaw<{ year: number }[]>`
    SELECT DISTINCT EXTRACT(YEAR FROM "date")::int AS "year" FROM "Show" WHERE "bandId" = ${bandId}
    UNION
    SELECT DISTINCT EXTRACT(YEAR FROM "date")::int AS "year" FROM "FinanceEntry" WHERE "bandId" = ${bandId}
  `;
  return [...new Set([currentYear, ...rows.map((r) => r.year)])].sort((a, b) => b - a);
}

export const showMoneySelect = {
  id: true,
  date: true,
  cacheCents: true,
  paymentStatus: true,
  paymentDueDate: true,
  paidAt: true,
  cancelledAt: true,
  privateCity: true,
  venue: { select: { name: true } },
} as const;

export const entryMoneySelect = {
  id: true,
  type: true,
  category: true,
  description: true,
  amountCents: true,
  date: true,
  paidAt: true,
  showId: true,
  lineupMemberId: true,
} as const;

/** Shows e lançamentos com data no período [gte, lt). */
export function fetchPeriodMoney(bandId: string, { gte, lt }: { gte: Date; lt: Date }) {
  // Só gte/lt: o período traz outros campos (ano, mês) que o Prisma rejeita.
  const range = { gte, lt };
  return Promise.all([
    prisma.show.findMany({
      where: { bandId, date: range },
      select: showMoneySelect,
      orderBy: { date: "asc" },
    }),
    prisma.financeEntry.findMany({
      where: { bandId, date: range },
      select: entryMoneySelect,
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
  ]);
}

/** Nome exibido do show nas telas financeiras. */
export function showLabel(show: { venue: { name: string } | null; privateCity: string | null }): string {
  return show.venue?.name ?? `Evento particular${show.privateCity ? ` · ${show.privateCity}` : ""}`;
}

/** Shows da banda para o select "Show relacionado" (mais recentes primeiro). */
export async function showOptions(bandId: string): Promise<{ id: string; label: string }[]> {
  const shows = await prisma.show.findMany({
    where: { bandId },
    select: { id: true, date: true, venue: { select: { name: true } }, privateCity: true },
    orderBy: { date: "desc" },
    take: 300,
  });
  return shows.map((s) => ({ id: s.id, label: `${formatDateOnly(s.date)} · ${showLabel(s)}` }));
}

/**
 * Caixa da banda hoje (regime de caixa): saldo inicial + cachês recebidos + receitas pagas − despesas
 * pagas − repasses pagos, só movimentos pagos de `cashOpeningDate` até hoje. "A repassar" = partes
 * (formação atual) dos integrantes ainda sem repasse pago nos cachês recebidos.
 */
export async function fetchCash(bandId: string, today: Date) {
  const band = await prisma.band.findUnique({
    where: { id: bandId },
    select: { cashOpeningCents: true, cashOpeningDate: true },
  });
  const openingDate = band?.cashOpeningDate ?? null;
  const paidAt = cashWindowFilter(openingDate, today);
  // Show pago sem data de recebimento (dados antigos) conta como recebido na data do show.
  const paidShow = {
    bandId,
    paymentStatus: "PAGO" as const,
    cancelledAt: null,
    OR: [{ paidAt }, { paidAt: null, date: paidAt }],
  };
  const [cache, entries, unpaidOut, lineup] = await Promise.all([
    prisma.show.aggregate({ where: paidShow, _sum: { cacheCents: true } }),
    prisma.financeEntry.groupBy({
      by: ["type", "category"],
      where: { bandId, paidAt },
      _sum: { amountCents: true },
    }),
    prisma.show.findMany({
      where: { ...paidShow, cacheCents: { gt: 0 } },
      select: {
        id: true,
        date: true,
        paidAt: true,
        cacheCents: true,
        splitExcludedIds: true,
        privateCity: true,
        venue: { select: { name: true } },
        financeEntries: {
          where: { category: "INTEGRANTES", paidAt: { not: null }, lineupMemberId: { not: null } },
          select: { lineupMemberId: true },
        },
      },
      orderBy: { date: "desc" },
    }),
    listLineup(bandId),
  ]);

  const sum = (match: (e: (typeof entries)[number]) => boolean) =>
    entries.filter(match).reduce((total, e) => total + (e._sum.amountCents ?? 0), 0);
  // Por integrante: só quem ainda não tem repasse pago naquele show (lib/lineup.ts → pendingPayouts).
  const pendingShows = pendingPayouts(
    unpaidOut.map((s) => ({
      id: s.id,
      label: showLabel(s),
      date: s.date,
      cacheCents: s.cacheCents ?? 0,
      receivedOn: s.paidAt ?? s.date,
      paidMemberIds: s.financeEntries.flatMap((e) => (e.lineupMemberId ? [e.lineupMemberId] : [])),
      excludedIds: s.splitExcludedIds,
    })),
    lineup,
  );

  return {
    openingCents: band?.cashOpeningCents ?? 0,
    openingDate,
    pendingShows,
    summary: summarizeCash({
      openingCents: band?.cashOpeningCents ?? 0,
      cacheReceivedCents: cache._sum.cacheCents ?? 0,
      otherIncomeCents: sum((e) => e.type === "RECEITA"),
      expenseCents: sum((e) => e.type === "DESPESA" && e.category !== "INTEGRANTES"),
      payoutCents: sum((e) => e.type === "DESPESA" && e.category === "INTEGRANTES"),
      pendingPayoutCents: pendingShows.reduce((total, s) => total + s.amountCents, 0),
    }),
  };
}
