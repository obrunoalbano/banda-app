/**
 * O que o app espera encontrar no Stripe. Valores conferidos com lib/plans.ts e lib/billing.ts por
 * tests/stripe-catalog.test.ts: mudou o preço, mude nos dois (e no site do produto).
 */
export const PRODUCT = {
  id: "banda_app_pro",
  name: "banda app Pro",
  description: "Plano Pro, por banda.",
};

export const PRICES = [
  { lookup_key: "banda_pro_mensal", unit_amount: 3990, interval: "month", nickname: "Mensal" },
  { lookup_key: "banda_pro_anual", unit_amount: 39900, interval: "year", nickname: "Anual" },
];

/** Avisos tratados por lib/stripe-sync.ts (subscriptionIdFromEvent). */
export const WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
];
