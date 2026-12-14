import type { CacheShareType } from "@/app/generated/prisma/enums";
import { formatCents } from "./money";

/**
 * Integrantes da formação da banda (Dados da banda) e a divisão do cachê do show entre eles.
 * Porcentagem guardada em centésimos de ponto percentual (`bps`: 1250 = 12,5%); valor fixo em centavos.
 */

export const MAX_PERCENT_BPS = 10_000;

export const CACHE_SHARE_TYPE_LABELS: Record<CacheShareType, string> = {
  PERCENT: "Porcentagem do cachê",
  FIXED: "Valor fixo por show",
};

export type LineupShare = {
  cacheShareType: CacheShareType | null;
  cachePercentBps: number | null;
  cacheFixedCents: number | null;
};

const percentFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** 1250 → "12,5%". */
export function formatPercentBps(bps: number): string {
  return `${percentFmt.format(bps / 100)}%`;
}

/** "12,5" / "12.5" / "12,5%" → 1250. `null` se vazio, inválido, ≤ 0, > 100 ou com mais de 2 casas. */
export function parsePercentToBps(text: string): number | null {
  const clean = text.trim().replace("%", "").trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean)) return null;
  const bps = Math.round(Number(clean) * 100);
  return bps > 0 && bps <= MAX_PERCENT_BPS ? bps : null;
}

/** 1250 → "12,5" (para o campo do formulário). */
export function bpsToInput(bps: number | null): string {
  return bps === null ? "" : percentFmt.format(bps / 100);
}

/** Texto curto da parte do cachê: "12,5% do cachê", "R$ 300,00 por show" ou `null` (não definida). */
export function cacheShareLabel(share: LineupShare): string | null {
  if (share.cacheShareType === "PERCENT" && share.cachePercentBps) {
    return `${formatPercentBps(share.cachePercentBps)} do cachê`;
  }
  if (share.cacheShareType === "FIXED" && share.cacheFixedCents)
    return `${formatCents(share.cacheFixedCents)} por show`;
  return null;
}

/** Quanto o integrante recebe de um cachê (centavos). Porcentagem arredonda para o centavo. */
export function shareAmountCents(cacheCents: number, share: LineupShare): number {
  if (share.cacheShareType === "PERCENT" && share.cachePercentBps) {
    return Math.round((cacheCents * share.cachePercentBps) / MAX_PERCENT_BPS);
  }
  if (share.cacheShareType === "FIXED" && share.cacheFixedCents) return share.cacheFixedCents;
  return 0;
}

/**
 * Divisão do cachê de um show entre os integrantes com parte definida. Quem está em `excludedIds`
 * (não fez o show) aparece com `excluded: true` e valor 0. A PORCENTAGEM de quem não tocou é
 * redistribuída entre quem tocou com porcentagem, proporcional à parte de cada um (4 × 25% → 3 × 33,33%;
 * `adjusted: true`, `baseLabel` = parte cadastrada). Valor fixo não muda; o fixo de quem não tocou (ou
 * a porcentagem, se ninguém que tocou tem porcentagem) fica para a banda. Redistribuído arredonda para
 * baixo, para a soma nunca passar do cachê.
 */
export function cacheSplit<T extends LineupShare & { id: string; name: string }>(
  cacheCents: number,
  lineup: T[],
  excludedIds: readonly string[] = [],
) {
  const withShare = lineup.filter((m) => cacheShareLabel(m) !== null);
  const percentBps = (m: LineupShare) => (m.cacheShareType === "PERCENT" ? (m.cachePercentBps ?? 0) : 0);
  const allBps = withShare.reduce((sum, m) => sum + percentBps(m), 0);
  const playingBps = withShare.filter((m) => !excludedIds.includes(m.id)).reduce((sum, m) => sum + percentBps(m), 0);
  const redistribute = playingBps > 0 && playingBps < allBps;

  const rows = withShare.map((m) => {
    const excluded = excludedIds.includes(m.id);
    const baseLabel = cacheShareLabel(m)!;
    const bps = percentBps(m);
    if (!excluded && redistribute && bps > 0) {
      const effectiveBps = (bps * allBps) / playingBps;
      return {
        id: m.id,
        name: m.name,
        label: `${formatPercentBps(Math.round(effectiveBps))} do cachê`,
        baseLabel,
        adjusted: true,
        excluded,
        amountCents: Math.floor((cacheCents * bps * allBps) / (MAX_PERCENT_BPS * playingBps)),
      };
    }
    return {
      id: m.id,
      name: m.name,
      label: baseLabel,
      baseLabel,
      adjusted: false,
      excluded,
      amountCents: excluded ? 0 : shareAmountCents(cacheCents, m),
    };
  });
  const totalCents = rows.reduce((sum, r) => sum + r.amountCents, 0);
  return { rows, totalCents, remainderCents: cacheCents - totalCents };
}

/** Nova lista de quem fica fora da divisão do show (sem repetir; incluir de novo tira da lista). */
export function toggleSplitExclusion(current: readonly string[], memberId: string, included: boolean): string[] {
  const rest = current.filter((id) => id !== memberId);
  return included ? rest : [...rest, memberId];
}

/** Soma das porcentagens (bps) da formação, opcionalmente trocando/ignorando um integrante (edição). */
export function percentTotalBps(
  lineup: (LineupShare & { id: string })[],
  replace?: { id?: string; bps: number },
): number {
  const others = lineup.filter((m) => m.id !== replace?.id);
  const sum = others.reduce((s, m) => s + (m.cacheShareType === "PERCENT" ? (m.cachePercentBps ?? 0) : 0), 0);
  return sum + (replace?.bps ?? 0);
}

/** Erro quando as porcentagens da formação passam de 100%. */
export function percentOverflowError(totalBps: number): string | null {
  return totalBps > MAX_PERCENT_BPS
    ? `As porcentagens dos integrantes somariam ${formatPercentBps(totalBps)} do cachê (máximo 100%).`
    : null;
}

/**
 * Repasses pendentes dos cachês recebidos: por show, a soma das partes dos integrantes que ainda não têm
 * repasse pago naquele show e que fizeram o show (fora de `excludedIds`). Só conta integrante cadastrado
 * até o dia do recebimento (cadastrar a formação hoje não gera pendência de shows antigos).
 */
export function pendingPayouts<
  S extends { id: string; cacheCents: number; receivedOn: Date; paidMemberIds: string[]; excludedIds?: string[] },
  M extends LineupShare & { id: string; name: string; createdAt: Date },
>(shows: S[], lineup: M[]): (S & { amountCents: number })[] {
  return shows
    .map((show) => {
      // Divisão com quem estava na formação no recebimento (inclui a redistribuição de quem não tocou).
      const eligible = lineup.filter((m) => startOfUtcDay(m.createdAt) <= show.receivedOn.getTime());
      const split = cacheSplit(show.cacheCents, eligible, show.excludedIds ?? []);
      const amountCents = split.rows
        .filter((r) => !show.paidMemberIds.includes(r.id))
        .reduce((sum, r) => sum + r.amountCents, 0);
      return { ...show, amountCents };
    })
    .filter((s) => s.amountCents > 0);
}

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
