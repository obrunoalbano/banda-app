import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { jsonError } from "@/lib/api";
import { getStripe, isBillingEnabled } from "@/lib/stripe";
import { subscriptionIdFromEvent, syncSubscription } from "@/lib/stripe-sync";

/**
 * Avisos do Stripe (pagamento, renovação, falha, cancelamento). Liberado no proxy (sem sessão):
 * a proteção é a assinatura do corpo com STRIPE_WEBHOOK_SECRET. Pode chegar repetido ou fora de
 * ordem; erro aqui responde 500 e o Stripe tenta de novo por até 3 dias.
 */
export async function POST(request: Request) {
  if (!isBillingEnabled()) return jsonError(503, "Stripe não configurado.");
  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonError(400, "Assinatura ausente");
  let event: Stripe.Event;
  try {
    // Corpo cru: qualquer mudança (ex.: JSON.parse) invalida a assinatura.
    event = await getStripe().webhooks.constructEventAsync(
      await request.text(),
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!.trim(),
    );
  } catch {
    return jsonError(400, "Assinatura inválida");
  }
  const subscriptionId = subscriptionIdFromEvent(event);
  if (!subscriptionId) return NextResponse.json({ ignored: true });
  try {
    const bandId = await syncSubscription(subscriptionId);
    return NextResponse.json(bandId ? { ok: true } : { ignored: true });
  } catch (error) {
    console.error(`[stripe] ${event.type} ${event.id}:`, error instanceof Error ? error.message : error);
    return jsonError(500, "Falha ao atualizar a assinatura");
  }
}
