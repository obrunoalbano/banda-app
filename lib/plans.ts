import type { PlanCycle } from "@/app/generated/prisma/enums";
import { addDays } from "@/lib/finance";
import { formatDateOnly, formatWeekdayDayMonth } from "@/lib/format";
import type { ModuleAccess } from "@/lib/permissions";
import { todayDateOnly } from "@/lib/shows";

/**
 * Planos Grátis e Pro (por banda). Funções puras, seguras para client — com teste.
 * O plano entra no contexto da banda (lib/session.ts) e a API confere de novo. Ver docs/planos.md.
 * Preços e limites também estão no site do produto (seção #planos): mude os dois juntos.
 */

export const TRIAL_DAYS = 15;

export const PLAN_PRICE = { monthlyCents: 3990, yearlyCents: 39900 } as const;

export const PLAN_CYCLE_LABELS: Record<PlanCycle, string> = { MENSAL: "Mensal", ANUAL: "Anual" };

/** O que o Grátis limita. O resto é igual nos dois planos ou só existe no Pro. */
export const FREE_LIMITS = {
  repertoires: 3,
  outreachMessages: 2,
  aiPerWeek: 2,
  epkVideos: 1,
} as const;

/** Aviso no Início quando faltam até N dias para o Pro acabar. */
export const ENDING_SOON_DAYS = 5;

/** Cookie do "Agora não" do aviso: `<bandId>:<dia>`. */
export const PLAN_NOTICE_COOKIE = "aviso_plano";

export type PlanDates = {
  createdAt: Date;
  trialEndsOn: Date | null;
  /** Pro liberado pela equipe. */
  proUntil: Date | null;
  /** Assinatura no Stripe (lib/billing.ts). */
  subscription: { status: string | null; accessUntil: Date | null; nextChargeOn: Date | null } | null;
  freeAcceptedAt: Date | null;
};

export type BandPlan = {
  isPro: boolean;
  /** Pro de teste ou assinatura liberada. No Grátis: o que acabou por último. */
  source: "teste" | "assinatura";
  /**
   * Último dia do Pro, inclusive (no Grátis, já passou). Com renovação automática inclui a tolerância
   * do pagamento: mostre `nextChargeOn`, não esta data.
   */
  lastDay: Date;
  /** Dias até o último dia (0 = termina hoje; negativo = já acabou). */
  daysLeft: number;
  /** O Pro acabou e a banda ainda não escolheu como continuar. */
  choicePending: boolean;
  /** automatica = o Stripe renova; atrasada = o último pagamento não passou; null = tem data para acabar. */
  renewal: "automatica" | "atrasada" | null;
  /** Próxima cobrança (só com renovação automática). */
  nextChargeOn: Date | null;
};

/** Plano de hoje. `today` = data pura (todayDateOnly). */
export function resolvePlan(band: PlanDates, today: Date): BandPlan {
  const trialEnd = band.trialEndsOn ?? trialLastDay(band.createdAt);
  const sub = band.subscription;
  // Vale o que terminar depois: teste, liberação da equipe ou assinatura no Stripe.
  const paidEnds = [band.proUntil, sub?.accessUntil ?? null].filter((d) => d !== null && d >= trialEnd) as Date[];
  const paid = paidEnds.length > 0;
  const lastDay = paid ? new Date(Math.max(...paidEnds.map((d) => d.getTime()))) : trialEnd;
  const daysLeft = Math.round((lastDay.getTime() - today.getTime()) / 86_400_000);
  const isPro = daysLeft >= 0;
  // Uma escolha feita antes deste fim (ex.: assinou de novo depois) não vale para ele.
  const chosen = band.freeAcceptedAt !== null && todayDateOnly(band.freeAcceptedAt) > lastDay;
  const running = !!sub?.accessUntil && sub.accessUntil >= today;
  const nextChargeOn = running ? sub.nextChargeOn : null;
  const renewal = nextChargeOn ? "automatica" : running && sub.status === "past_due" ? "atrasada" : null;
  return {
    isPro,
    source: paid ? "assinatura" : "teste",
    lastDay,
    daysLeft,
    choicePending: !isPro && !chosen,
    renewal,
    nextChargeOn,
  };
}

/** Último dia do teste de uma banda criada em `createdAt`. */
export function trialLastDay(createdAt: Date): Date {
  return addDays(todayDateOnly(createdAt), TRIAL_DAYS);
}

/** Nível por módulo com o plano aplicado: o Financeiro inteiro é do Pro. */
export function planAccess(access: ModuleAccess, plan: Pick<BandPlan, "isPro">): ModuleAccess {
  return plan.isPro ? access : { ...access, financeiro: null };
}

/** Itens do menu que só existem no Pro (selo "Pro" no Grátis). */
const PRO_PATHS = ["/financeiro", "/fluxo", "/explorar", "/banda/perfis"];
export function isProPath(path: string): boolean {
  return PRO_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/** "Pro", "Teste do Pro" ou "Grátis". */
export function planLabel(plan: Pick<BandPlan, "isPro" | "source">): string {
  if (!plan.isPro) return "Grátis";
  return plan.source === "teste" ? "Teste do Pro" : "Pro";
}

/** Data do último dia: com o dia da semana quando está perto. */
export function planDateLabel(plan: Pick<BandPlan, "lastDay" | "daysLeft">): string {
  return Math.abs(plan.daysLeft) <= 7 ? formatWeekdayDayMonth(plan.lastDay) : formatDateOnly(plan.lastDay);
}

/** Últimos dias do Pro: hora de avisar e de renovar. Com renovação automática não há fim a avisar. */
export function isEndingSoon(plan: Pick<BandPlan, "isPro" | "daysLeft" | "renewal">): boolean {
  return plan.isPro && plan.renewal !== "automatica" && plan.daysLeft <= ENDING_SOON_DAYS;
}

/** Último dia de uma assinatura que começa em `from`: mesmo dia do mês ou do ano seguinte. */
export function cycleEnd(from: Date, cycle: PlanCycle): Date {
  const month = from.getUTCMonth() + (cycle === "ANUAL" ? 12 : 1);
  // Dia 31 num mês de 30 (ou 29/02): fica no último dia do mês.
  const lastOfMonth = new Date(Date.UTC(from.getUTCFullYear(), month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(from.getUTCFullYear(), month, Math.min(from.getUTCDate(), lastOfMonth)));
}

/** "Faltam 2 dias do teste do Pro". */
export function endingTitle(plan: Pick<BandPlan, "source" | "daysLeft">): string {
  const what = plan.source === "teste" ? "teste do Pro" : "Pro";
  if (plan.daysLeft === 0) return `O ${what} termina hoje`;
  return plan.daysLeft === 1 ? `Falta 1 dia do ${what}` : `Faltam ${plan.daysLeft} dias do ${what}`;
}

/** Resposta da API (e texto da tela) para o que só existe no Pro. `what` com artigo: "O Financeiro". */
export function proOnlyMessage(what: string): string {
  return `${what} faz parte do plano Pro. Quem administra a banda pode assinar em Minha banda → Plano.`;
}

/**
 * Itens que continuam editáveis no Grátis: os escolhidos e, se sobrar vaga (nada escolhido ou um
 * escolhido foi removido), os mais antigos. `ids` em ordem de criação.
 */
export function allowedIds(ids: string[], limit: number, chosen: string[] = []): Set<string> {
  const kept = ids.filter((id) => chosen.includes(id)).slice(0, limit);
  const rest = ids.filter((id) => !kept.includes(id));
  return new Set([...kept, ...rest.slice(0, limit - kept.length)]);
}

/** Bloqueios do Grátis nos repertórios. */
export const REPERTOIRE_LIMIT_ERROR = `O plano Grátis tem até ${FREE_LIMITS.repertoires} repertórios. Remova um ou assine o Pro em Minha banda → Plano.`;
export const REPERTOIRE_LOCKED_ERROR =
  "No plano Grátis, este repertório abre só para leitura. Para alterar, assine o Pro em Minha banda → Plano.";
export const OUTREACH_LIMIT_ERROR = `O plano Grátis tem até ${FREE_LIMITS.outreachMessages} abordagens. Remova uma ou assine o Pro em Minha banda → Plano.`;
export const OUTREACH_LOCKED_ERROR =
  "No plano Grátis, esta abordagem fica guardada. Para usar, remova outra ou assine o Pro em Minha banda → Plano.";

/** Segunda-feira da semana de `day` (data pura): a cota de IA do Grátis é por semana. */
export function weekStart(day: Date): Date {
  return addDays(day, -((day.getUTCDay() + 6) % 7));
}
