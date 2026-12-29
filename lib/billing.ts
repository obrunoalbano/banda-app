import type { PlanCycle } from "@/app/generated/prisma/enums";
import { addDays } from "@/lib/finance";
import { todayDateOnly } from "@/lib/shows";

/**
 * Regras da assinatura no Stripe: o que cada situação dá de acesso ao Pro e quando cobrar.
 * Funções puras — com teste. As chamadas ao Stripe ficam em lib/stripe.ts. Ver docs/planos.md §5.
 */

/**
 * Dias de Pro depois do vencimento enquanto o pagamento não entra. O Pix recorrente leva de 3 a 7
 * dias para confirmar; o resto é o tempo de a banda trocar um cartão recusado.
 */
export const PAYMENT_GRACE_DAYS = 10;

/** Assinatura que ainda existe no Stripe: gerenciar no portal, nunca criar outra (cobraria duas vezes). */
const MANAGEABLE = new Set(["trialing", "active", "past_due", "unpaid", "paused"]);
export const isManageable = (status: string | null | undefined): boolean => !!status && MANAGEABLE.has(status);

/** Cobrança que não passou: o Stripe ainda tenta (`past_due`) ou já desistiu (`unpaid`). */
export const LATE_STATUSES = ["past_due", "unpaid"];
export const isLate = (status: string | null | undefined): boolean => !!status && LATE_STATUSES.includes(status);

/** Situação da assinatura no painel da equipe. */
export const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = {
  trialing: "ativa, ainda sem cobrança",
  active: "ativa",
  past_due: "pagamento atrasado",
  unpaid: "não paga",
  paused: "pausada",
  canceled: "encerrada",
  incomplete: "primeiro pagamento pendente",
  incomplete_expired: "primeiro pagamento não feito",
};

/** Só o que importa da assinatura do Stripe (datas em segundos). */
export type StripeSubscriptionState = {
  status: string;
  periodStart: number;
  periodEnd: number;
  cancelAtPeriodEnd: boolean;
  cancelAt: number | null;
  endedAt: number | null;
};

const DAY = 24 * 60 * 60;
const dayOf = (seconds: number) => todayDateOnly(new Date(seconds * 1000));
/** Último dia inteiro ou parcial antes do instante: meia-noite do dia 14 → dia 13. */
const lastDayBefore = (seconds: number) => dayOf(seconds - 1);
const earlier = (a: Date, b: Date) => (a < b ? a : b);

/**
 * Até quando a assinatura garante o Pro e quando é a próxima cobrança.
 * `previousAccess` = o que esta MESMA assinatura garantia antes: ao encerrar, o prazo nunca aumenta.
 */
export function subscriptionAccess(
  sub: StripeSubscriptionState,
  previousAccess: Date | null,
): { accessUntil: Date | null; nextChargeOn: Date | null } {
  const ends = sub.cancelAt ?? (sub.cancelAtPeriodEnd ? sub.periodEnd : null);
  if (sub.status === "trialing" || sub.status === "active") {
    if (ends !== null) return { accessUntil: lastDayBefore(ends), nextChargeOn: null };
    return { accessUntil: addDays(dayOf(sub.periodEnd), PAYMENT_GRACE_DAYS), nextChargeOn: dayOf(sub.periodEnd) };
  }
  if (sub.status === "past_due") {
    // O Stripe já virou o período mesmo sem receber: a tolerância conta do vencimento (início do período).
    const grace = addDays(dayOf(sub.periodStart), PAYMENT_GRACE_DAYS);
    return { accessUntil: ends === null ? grace : earlier(grace, lastDayBefore(ends)), nextChargeOn: null };
  }
  // Encerrada, não paga ou primeiro pagamento incompleto.
  if (!previousAccess) return { accessUntil: null, nextChargeOn: null };
  return {
    accessUntil: sub.endedAt === null ? previousAccess : earlier(previousAccess, dayOf(sub.endedAt)),
    nextChargeOn: null,
  };
}

/**
 * Quem assina com dias de Pro sobrando só paga depois deles. Devolve o instante da primeira cobrança
 * (em segundos) ou `null` para cobrar na hora. O Stripe exige pelo menos 48 horas de antecedência:
 * nos dois últimos dias, a banda ganha as horas que faltam.
 */
export function firstChargeAt(plan: { isPro: boolean; lastDay: Date }, now: Date): number | null {
  if (!plan.isPro) return null;
  // Meia-noite de Brasília (UTC−3) do dia seguinte ao último dia de Pro.
  const afterLastDay = addDays(plan.lastDay, 1).getTime() / 1000 + 3 * 60 * 60;
  return Math.max(afterLastDay, Math.ceil(now.getTime() / 1000) + 2 * DAY + 60 * 60);
}

/** Chaves dos preços no Stripe (criados por `npm run stripe:setup`). */
export const PRICE_LOOKUP_KEYS: Record<PlanCycle, string> = { MENSAL: "banda_pro_mensal", ANUAL: "banda_pro_anual" };

export function cycleFromInterval(interval: string | undefined): PlanCycle {
  return interval === "year" ? "ANUAL" : "MENSAL";
}

/** O que o botão "Assinar o Pro" faz agora. */
export type SubscribeState = {
  /** pedido = sem Stripe configurado, a equipe combina · pagar = Checkout · regularizar = portal. */
  mode: "pedido" | "pagar" | "regularizar";
  requested: boolean;
};
