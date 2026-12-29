import type { PlanCycle } from "@/app/generated/prisma/enums";
import type { Tone } from "@/components/ui/styles";
import { isLate, PAYMENT_GRACE_DAYS } from "@/lib/billing";
import { addDays } from "@/lib/finance";
import { formatDateOnly, formatRelative, formatWeekdayDayMonth } from "@/lib/format";
import { formatCents } from "@/lib/money";
import {
  ENDING_SOON_DAYS,
  isEndingSoon,
  PLAN_CYCLE_LABELS,
  PLAN_PRICE,
  resolvePlan,
  type BandPlan,
  type PlanDates,
} from "@/lib/plans";

/**
 * Visão geral do painel da equipe (/admin): o que precisa de atenção e os números dos planos.
 * Funções puras — com teste. As consultas ficam em lib/admin-overview-query.ts. Ver docs/admin.md §4.1.
 */

/** Por quantos dias uma banda que não respondeu continua na lista (depois ela só acumularia). */
export const ATTENTION_DAYS = 7;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type OverviewBand = Omit<PlanDates, "subscription"> & {
  id: string;
  name: string;
  phone: string;
  proRequestedAt: Date | null;
  proRequestedCycle: PlanCycle | null;
  subscription:
    | (NonNullable<PlanDates["subscription"]> & {
        subscriptionId: string | null;
        cycle: PlanCycle | null;
        createdAt: Date;
        updatedAt: Date;
      })
    | null;
};

export type AttentionKind = "pagamento" | "pedido" | "prazo" | "parou";

/** Filtros da lista, do mais urgente ao menos urgente (é também a ordem das linhas). */
export const ATTENTION_LABELS: Record<AttentionKind, string> = {
  pagamento: "Pagamento",
  pedido: "Pedidos",
  prazo: "Fim do Pro",
  parou: "Parou no pagamento",
};
export const ATTENTION_KINDS = Object.keys(ATTENTION_LABELS) as AttentionKind[];

export type AttentionItem = {
  bandId: string;
  name: string;
  phone: string;
  kind: AttentionKind;
  tag: string;
  tone: Tone;
  text: string;
  /** Ordem dentro do mesmo tipo (menor primeiro). */
  sort: number;
};

function daysText(date: Date, daysLeft: number): string {
  if (daysLeft === 0) return "hoje";
  if (daysLeft === 1) return "amanhã";
  if (daysLeft === -1) return "ontem";
  return formatWeekdayDayMonth(date);
}

const cycleText = (cycle: PlanCycle | null) => (cycle ? `Plano ${PLAN_CYCLE_LABELS[cycle].toLowerCase()}` : "Plano Pro");

/** Quando a banda abriu o pagamento e não terminou; `null` = não é o caso. */
function stoppedCheckoutAt(sub: OverviewBand["subscription"]): Date | null {
  if (!sub) return null;
  // O cliente no Stripe nasce ao abrir o pagamento; a assinatura, só quando ele termina.
  if (!sub.subscriptionId) return sub.createdAt;
  return sub.status === "incomplete" || sub.status === "incomplete_expired" ? sub.updatedAt : null;
}

/** O que mais importa nesta banda hoje: uma linha por banda, no máximo. */
export function attentionFor(band: OverviewBand, today: Date, now: Date): AttentionItem | null {
  const base = { bandId: band.id, name: band.name, phone: band.phone };
  const sub = band.subscription;

  if (sub?.accessUntil && isLate(sub.status)) {
    // A tolerância conta do vencimento (lib/billing.ts).
    const due = formatDateOnly(addDays(sub.accessUntil, -PAYMENT_GRACE_DAYS));
    const end = formatDateOnly(sub.accessUntil);
    return {
      ...base,
      kind: "pagamento",
      tag: "Pagamento atrasado",
      tone: "danger",
      text: `${cycleText(sub.cycle)}, venceu em ${due}. ${sub.accessUntil >= today ? `Sem pagamento, o Pro acaba em ${end}.` : `O Pro acabou em ${end}.`}`,
      sort: sub.accessUntil.getTime(),
    };
  }

  if (band.proRequestedAt) {
    const cycle = band.proRequestedCycle;
    const price = cycle === "ANUAL" ? PLAN_PRICE.yearlyCents : PLAN_PRICE.monthlyCents;
    return {
      ...base,
      kind: "pedido",
      tag: "Pediu o Pro",
      tone: "info",
      text: `${cycleText(cycle)}${cycle ? `, ${formatCents(price)}` : ""}. Pediu ${formatRelative(band.proRequestedAt, now)}.`,
      sort: band.proRequestedAt.getTime(),
    };
  }

  const plan = resolvePlan(band, today);
  const stoppedAt = plan.renewal ? null : stoppedCheckoutAt(sub);
  // Na primeira hora a pessoa ainda pode estar pagando.
  const age = stoppedAt ? now.getTime() - stoppedAt.getTime() : 0;
  if (stoppedAt && age >= HOUR && age < ATTENTION_DAYS * DAY) {
    return {
      ...base,
      kind: "parou",
      tag: "Parou no pagamento",
      tone: "neutral",
      text: `Abriu o pagamento do Pro ${formatRelative(stoppedAt, now)} e não terminou.`,
      sort: -stoppedAt.getTime(),
    };
  }

  const what = plan.source === "teste" ? "Teste" : "Pro";
  const deadline = { ...base, kind: "prazo", tone: "warning", sort: plan.lastDay.getTime() } as const;
  if (isEndingSoon(plan)) {
    return { ...deadline, tag: `${what} acabando`, text: `Acaba ${daysText(plan.lastDay, plan.daysLeft)}.` };
  }
  if (plan.choicePending && plan.daysLeft >= -ATTENTION_DAYS) {
    return {
      ...deadline,
      tag: `${what} acabou`,
      text: `Acabou ${daysText(plan.lastDay, plan.daysLeft)}. Ainda não escolheu entre Grátis e Pro.`,
    };
  }
  return null;
}

/** Lista completa, do mais urgente ao menos urgente. */
export function attentionList(bands: OverviewBand[], today: Date, now: Date): AttentionItem[] {
  return bands
    .map((b) => attentionFor(b, today, now))
    .filter((item) => item !== null)
    .sort(
      (a, b) =>
        ATTENTION_KINDS.indexOf(a.kind) - ATTENTION_KINDS.indexOf(b.kind) ||
        a.sort - b.sort ||
        a.name.localeCompare(b.name, "pt-BR"),
    );
}

/** Situação do plano no painel. Toda banda ativa está em exatamente um grupo. */
export type PlanGroup = "teste" | "assinante" | "prazo" | "gratis";

export const PLAN_GROUP_LABELS: Record<PlanGroup, string> = {
  teste: "Em teste",
  assinante: "Assinantes",
  prazo: "Pro com data para acabar",
  gratis: "Grátis",
};

/** `prazo` = Pro liberado pela equipe ou assinatura cancelada que ainda não acabou. */
export function planGroup(plan: Pick<BandPlan, "isPro" | "source" | "renewal">): PlanGroup {
  if (!plan.isPro) return "gratis";
  if (plan.renewal) return "assinante";
  return plan.source === "teste" ? "teste" : "prazo";
}

/** Data que importa em cada plano, para a lista de bandas; `null` no Grátis. */
export function planDateHint(plan: BandPlan): string | null {
  if (!plan.isPro) return null;
  if (plan.renewal === "atrasada") return `Pagamento atrasado, Pro até ${formatDateOnly(plan.lastDay)}`;
  if (plan.nextChargeOn) return `Próxima cobrança em ${formatDateOnly(plan.nextChargeOn)}`;
  return `Até ${formatDateOnly(plan.lastDay)}`;
}

/** Ids das bandas de cada grupo: quem acaba antes primeiro; no Grátis, quem saiu do Pro por último primeiro. */
export function bandsByPlanGroup(bands: OverviewBand[], today: Date): Record<PlanGroup, string[]> {
  const rows = bands
    .map((band) => ({ id: band.id, plan: resolvePlan(band, today) }))
    .sort((a, b) => a.plan.lastDay.getTime() - b.plan.lastDay.getTime());
  const ids = (group: PlanGroup) => rows.filter((r) => planGroup(r.plan) === group).map((r) => r.id);
  return { teste: ids("teste"), assinante: ids("assinante"), prazo: ids("prazo"), gratis: ids("gratis").reverse() };
}

export type PlanTotals = {
  trial: number;
  trialEndingSoon: number;
  /** Último dia do teste que acaba primeiro. */
  firstTrialEnd: Date | null;
  /** Assinaturas no Stripe que renovam (ou com pagamento atrasado ainda na tolerância). */
  monthly: number;
  yearly: number;
  /** Pro liberado pela equipe, sem assinatura no Stripe. */
  released: number;
  /** Estimativa: mensal + anual ÷ 12, sem descontar as taxas. */
  monthlyRevenueCents: number;
};

export function planTotals(bands: OverviewBand[], today: Date): PlanTotals {
  const rows: { band: OverviewBand; plan: BandPlan }[] = bands.map((band) => ({ band, plan: resolvePlan(band, today) }));
  const inGroup = (group: PlanGroup) => rows.filter(({ plan }) => planGroup(plan) === group);
  const trials = inGroup("teste");
  const subscribers = inGroup("assinante");
  const yearly = subscribers.filter(({ band }) => band.subscription?.cycle === "ANUAL").length;
  const monthly = subscribers.length - yearly;
  const ends = trials.map(({ plan }) => plan.lastDay.getTime());
  return {
    trial: trials.length,
    trialEndingSoon: trials.filter(({ plan }) => plan.daysLeft <= ENDING_SOON_DAYS).length,
    firstTrialEnd: ends.length ? new Date(Math.min(...ends)) : null,
    monthly,
    yearly,
    released: inGroup("prazo").filter(({ band }) => band.proUntil !== null && band.proUntil >= today).length,
    monthlyRevenueCents: monthly * PLAN_PRICE.monthlyCents + Math.round((yearly * PLAN_PRICE.yearlyCents) / 12),
  };
}

/** "4 mensais e 1 anual", "Ninguém assinou ainda"… com o Pro liberado pela equipe à parte. */
export function subscribersHint({ monthly, yearly, released }: Pick<PlanTotals, "monthly" | "yearly" | "released">): string {
  const cycles = [
    monthly ? `${monthly} ${monthly === 1 ? "mensal" : "mensais"}` : null,
    yearly ? `${yearly} ${yearly === 1 ? "anual" : "anuais"}` : null,
  ].filter(Boolean);
  const freed = released ? `${released} com Pro liberado pela equipe` : null;
  return [cycles.join(" e "), freed].filter(Boolean).join(" · ") || "Ninguém assinou ainda";
}

export function trialHint({ trial, trialEndingSoon, firstTrialEnd }: Pick<PlanTotals, "trial" | "trialEndingSoon" | "firstTrialEnd">): string {
  if (!trial || !firstTrialEnd) return "Nenhuma banda em teste";
  if (trialEndingSoon) return `${trialEndingSoon} ${trialEndingSoon === 1 ? "acaba" : "acabam"} em até ${ENDING_SOON_DAYS} dias`;
  return `O primeiro acaba em ${formatDateOnly(firstTrialEnd)}`;
}
