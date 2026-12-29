import "server-only";
import Stripe from "stripe";
import type { PlanCycle } from "@/app/generated/prisma/enums";
import { PRICE_LOOKUP_KEYS } from "@/lib/billing";
import { PLAN_PRICE } from "@/lib/plans";

/**
 * Cliente do Stripe e o que vem configurado lá (preços e portal). Só no servidor.
 * Sem as chaves, o app volta ao pedido manual de assinatura (docs/planos.md §5).
 */

export function isBillingEnabled(): boolean {
  // Sem o segredo do webhook a renovação nunca chegaria ao app: melhor não vender.
  return !!process.env.STRIPE_SECRET_KEY?.trim() && !!process.env.STRIPE_WEBHOOK_SECRET?.trim();
}

/** Pix recorrente depende de liberação na conta do Stripe: só oferece quando a equipe ligar. */
export function isPixEnabled(): boolean {
  return process.env.STRIPE_PIX?.trim() === "true";
}

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("STRIPE_SECRET_KEY não configurada.");
  // Só para testes: servidor local que imita a API do Stripe.
  const base = process.env.STRIPE_BASE_URL ? new URL(process.env.STRIPE_BASE_URL) : null;
  client = new Stripe(key, {
    maxNetworkRetries: 2,
    timeout: 15_000,
    telemetry: false,
    ...(base && {
      protocol: base.protocol === "http:" ? ("http" as const) : ("https" as const),
      host: base.hostname,
      port: base.port,
    }),
  });
  return client;
}

/** Preço do ciclo. Recusa se o valor no Stripe for diferente do que o app mostra. */
export async function getPlanPriceId(cycle: PlanCycle): Promise<string> {
  const { data } = await getStripe().prices.list({ lookup_keys: [PRICE_LOOKUP_KEYS[cycle]], active: true, limit: 1 });
  const price = data[0];
  const expected = cycle === "ANUAL" ? PLAN_PRICE.yearlyCents : PLAN_PRICE.monthlyCents;
  const interval = cycle === "ANUAL" ? "year" : "month";
  if (!price) throw new Error(`Preço ${PRICE_LOOKUP_KEYS[cycle]} não existe no Stripe. Rode npm run stripe:setup.`);
  if (price.unit_amount !== expected || price.currency !== "brl" || price.recurring?.interval !== interval) {
    throw new Error(`Preço ${PRICE_LOOKUP_KEYS[cycle]} no Stripe é diferente do que o app mostra.`);
  }
  return price.id;
}

/** Portal configurado por `npm run stripe:setup`. Sem ele, o Stripe usa o padrão da conta. */
export async function getPortalConfigurationId(): Promise<string | undefined> {
  const { data } = await getStripe().billingPortal.configurations.list({ active: true, limit: 100 });
  return data.find((c) => c.metadata?.app === "banda")?.id;
}

/** Cliente da banda no painel do Stripe (para a equipe). */
export function stripeCustomerUrl(customerId: string): string {
  const test = /^[rs]k_test_/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? "");
  return `https://dashboard.stripe.com/${test ? "test/" : ""}customers/${customerId}`;
}
