import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import { requireBandSession } from "@/lib/session";
import { todayDateOnly } from "@/lib/shows";
import { getStripe, isBillingEnabled } from "@/lib/stripe";
import { syncSubscription } from "@/lib/stripe-sync";

/**
 * Volta do Stripe (pagamento ou portal). Atualiza a assinatura na hora, sem esperar o aviso do
 * Stripe, e segue para a tela Plano. GET porque é o endereço de retorno; só relê a própria assinatura.
 */
export async function GET(request: Request) {
  // Mesma base do endereço de volta enviado ao Stripe: request.url pode trazer outro host e perder a sessão.
  const to = new URL("/banda/plano", await getPublicBaseUrl());
  const ctx = await requireBandSession();
  if (!ctx?.isAdmin || !isBillingEnabled()) return NextResponse.redirect(to);

  const sessionId = new URL(request.url).searchParams.get("sessao");
  const row = await prisma.bandSubscription.findUnique({ where: { bandId: ctx.bandId } });
  if (!row) return NextResponse.redirect(to);
  try {
    let subscriptionId = row.subscriptionId;
    if (sessionId) {
      const session = await getStripe().checkout.sessions.retrieve(sessionId);
      const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
      // Sessão de outra banda (ex.: trocou de banda no meio): não mostra resultado aqui.
      if (customer !== row.customerId) return NextResponse.redirect(to);
      subscriptionId = typeof session.subscription === "string" ? session.subscription : (session.subscription?.id ?? null);
    }
    if (subscriptionId) await syncSubscription(subscriptionId);
  } catch (error) {
    console.error("[stripe] retorno:", error instanceof Error ? error.message : error);
  }
  if (sessionId) {
    const after = await prisma.bandSubscription.findUnique({
      where: { bandId: ctx.bandId },
      select: { accessUntil: true },
    });
    const active = !!after?.accessUntil && after.accessUntil >= todayDateOnly();
    to.searchParams.set("assinatura", active ? "ok" : "processando");
  }
  return NextResponse.redirect(to);
}
