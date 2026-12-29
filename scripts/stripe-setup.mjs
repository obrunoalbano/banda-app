/**
 * Prepara a conta do Stripe: produto, preços, portal da assinatura e, se pedir, o aviso (webhook).
 * Pode rodar de novo: só cria o que falta. Usa STRIPE_SECRET_KEY do ambiente ou do .env.local.
 *
 *   npm run stripe:setup                                          # chave de teste (sk_test_…)
 *   npm run stripe:setup -- --webhook https://SEU-APP/api/stripe/webhook
 *   … --confirm-live                                              # obrigatório com chave de produção
 *
 * Ao criar o webhook, imprime UMA vez o segredo (whsec_…): copie para STRIPE_WEBHOOK_SECRET na Vercel.
 */
import dotenv from "dotenv";
import Stripe from "stripe";
import { PRICES, PRODUCT, WEBHOOK_EVENTS } from "./stripe-catalog.mjs";

dotenv.config({ path: ".env.local", quiet: true });
const args = process.argv.slice(2);
const webhookUrl = args.includes("--webhook") ? args[args.indexOf("--webhook") + 1] : null;
const key = process.env.STRIPE_SECRET_KEY?.trim();

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
if (!key) fail("Coloque STRIPE_SECRET_KEY no .env.local (chave secreta de teste, sk_test_…).");
const live = !/^[rs]k_test_/.test(key);
if (live && !args.includes("--confirm-live")) {
  fail("Esta é uma chave de PRODUÇÃO. Para criar os itens na conta de verdade, rode de novo com --confirm-live.");
}
if (args.includes("--webhook") && !/^https:\/\/.+\/api\/stripe\/webhook$/.test(webhookUrl ?? "")) {
  fail("Informe o endereço completo: --webhook https://SEU-APP/api/stripe/webhook");
}

const base = process.env.STRIPE_BASE_URL ? new URL(process.env.STRIPE_BASE_URL) : null;
const stripe = new Stripe(key, {
  telemetry: false,
  ...(base && { protocol: base.protocol.replace(":", ""), host: base.hostname, port: base.port }),
});
console.log(`→ Stripe: conta de ${live ? "PRODUÇÃO" : "teste"}`);

try {
  await ensureProduct();
  for (const price of PRICES) await ensurePrice(price);
  await ensurePortal();
  if (webhookUrl) await ensureWebhook(webhookUrl);
} catch (error) {
  fail(`Erro do Stripe: ${error.message}`);
}

async function ensureProduct() {
  try {
    await stripe.products.retrieve(PRODUCT.id);
    console.log("✓ Produto já existe");
  } catch (error) {
    if (error.code !== "resource_missing") throw error;
    await stripe.products.create(PRODUCT);
    console.log("✓ Produto criado");
  }
}

async function ensurePrice({ lookup_key, unit_amount, interval, nickname }) {
  const { data } = await stripe.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 });
  const same = data[0]?.unit_amount === unit_amount && data[0]?.currency === "brl" && data[0]?.recurring?.interval === interval;
  if (same) return console.log(`✓ Preço ${nickname.toLowerCase()} já existe`);
  // Valor mudou: cria outro e passa a chave para ele. Quem já assina continua no preço antigo.
  await stripe.prices.create({
    product: PRODUCT.id,
    currency: "brl",
    unit_amount,
    recurring: { interval },
    nickname,
    lookup_key,
    transfer_lookup_key: true,
  });
  console.log(`✓ Preço ${nickname.toLowerCase()} criado: R$ ${(unit_amount / 100).toFixed(2).replace(".", ",")}`);
}

async function ensurePortal() {
  const { data } = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
  if (data.some((c) => c.metadata?.app === "banda")) return console.log("✓ Portal da assinatura já existe");
  await stripe.billingPortal.configurations.create({
    metadata: { app: "banda" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["name", "email", "address", "tax_id"] },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
  });
  console.log("✓ Portal da assinatura criado");
}

async function ensureWebhook(url) {
  const { data } = await stripe.webhookEndpoints.list({ limit: 100 });
  const current = data.find((e) => e.url === url);
  if (current) {
    await stripe.webhookEndpoints.update(current.id, { enabled_events: WEBHOOK_EVENTS });
    return console.log("✓ Webhook já existe (o segredo está no painel do Stripe, em Webhooks)");
  }
  const created = await stripe.webhookEndpoints.create({
    url,
    enabled_events: WEBHOOK_EVENTS,
    // Mesma versão do pacote instalado: o formato dos avisos é o que o app lê.
    api_version: Stripe.API_VERSION,
  });
  console.log(`✓ Webhook criado\n\n  STRIPE_WEBHOOK_SECRET=${created.secret}\n\n  Copie agora para a Vercel: não aparece de novo aqui.`);
}
