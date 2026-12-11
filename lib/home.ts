import { isEntryOverdue, isShowOverdue, showIncomeCents, type EntryMoney, type ShowMoney } from "./finance";

/**
 * Início (resumo da banda): quanto falta receber, somando cachês de shows não pagos e receitas
 * avulsas pendentes — mesma regra do Financeiro (show cancelado ou sem cachê não conta).
 */
export function receivableTotals(
  shows: ShowMoney[],
  entries: EntryMoney[],
  today: Date,
): { totalCents: number; overdueCents: number; count: number } {
  let totalCents = 0;
  let overdueCents = 0;
  let count = 0;
  for (const show of shows) {
    const cents = showIncomeCents(show);
    if (show.paymentStatus !== "AGUARDANDO_PAGAMENTO" || cents <= 0) continue;
    totalCents += cents;
    count++;
    if (isShowOverdue(show, today)) overdueCents += cents;
  }
  for (const entry of entries) {
    if (entry.type !== "RECEITA" || entry.paidAt !== null) continue;
    totalCents += entry.amountCents;
    count++;
    if (isEntryOverdue(entry, today)) overdueCents += entry.amountCents;
  }
  return { totalCents, overdueCents, count };
}
