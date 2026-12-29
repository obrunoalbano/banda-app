import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { firstChargeAt, isManageable } from "@/lib/billing";
import { PLAN_PRICE } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import { getPlanPriceId, getStripe, isBillingEnabled, isPixEnabled } from "@/lib/stripe";
import { ensureCustomer, syncSubscription } from "@/lib/stripe-sync";
import { proRequestSchema } from "@/lib/validations";

const ALREADY = "A banda já tem uma assinatura. Atualize a página para gerenciar.";

/** Abre a página de pagamento do Stripe para assinar o Pro. Devolve `{ url }`. */
export const POST = withBand(async (request, { bandId, userId, plan }) => {
  const parsed = await parseBody(request, proRequestSchema);
  if (!parsed.ok) return parsed.response;
  if (!isBillingEnabled()) return jsonError(503, "O pagamento pelo app ainda não está disponível.");
  const { cycle } = parsed.data;

  const [band, user] = await Promise.all([
    prisma.band.findUniqueOrThrow({
      where: { id: bandId },
      select: { id: true, name: true, subscription: { select: { status: true } } },
    }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } }),
  ]);
  if (isManageable(band.subscription?.status)) return jsonError(409, ALREADY);

  try {
    const stripe = getStripe();
    const [price, customer, base] = await Promise.all([
      getPlanPriceId(cycle),
      ensureCustomer(band, user.email),
      getPublicBaseUrl(),
    ]);
    const [subscriptions, open] = await Promise.all([
      stripe.subscriptions.list({ customer, limit: 10 }),
      stripe.checkout.sessions.list({ customer, status: "open", limit: 10 }),
    ]);
    // O aviso do Stripe pode não ter chegado: confere lá antes de cobrar de novo.
    const live = subscriptions.data.find((s) => isManageable(s.status));
    if (live) {
      await syncSubscription(live.id);
      return jsonError(409, ALREADY);
    }
    // Só uma página de pagamento aberta por banda: duas virariam duas assinaturas.
    await Promise.all(open.data.map((s) => stripe.checkout.sessions.expire(s.id)));

    const trialEnd = firstChargeAt(plan, new Date());
    const amount = cycle === "ANUAL" ? PLAN_PRICE.yearlyCents : PLAN_PRICE.monthlyCents;
    const pix = isPixEnabled();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      locale: "pt-BR",
      line_items: [{ price, quantity: 1 }],
      // Filtro: o que a conta do Stripe não aceitar simplesmente não aparece.
      allowed_payment_method_types: pix ? ["card", "pix"] : ["card"],
      ...(pix && {
        payment_method_options: {
          pix: {
            mandate_options: {
              amount,
              amount_type: "fixed",
              payment_schedule: cycle === "ANUAL" ? "yearly" : "monthly",
              reference: "banda app Pro",
            },
          },
        },
      }),
      subscription_data: { metadata: { bandId }, ...(trialEnd && { trial_end: trialEnd }) },
      metadata: { bandId },
      success_url: `${base}/banda/plano/retorno?sessao={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/banda/plano`,
    });
    if (!session.url) throw new Error("Sessão de pagamento sem endereço.");
    return NextResponse.json({ url: session.url }, { status: 201 });
  } catch (error) {
    console.error("[stripe] checkout:", error instanceof Error ? error.message : error);
    return jsonError(502, "Não foi possível abrir o pagamento agora. Tente de novo em alguns minutos.");
  }
}, "admin");
