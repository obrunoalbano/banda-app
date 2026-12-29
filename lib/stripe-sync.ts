import "server-only";
import { after } from "next/server";
import type Stripe from "stripe";
import { cycleFromInterval, isLate, isManageable, LATE_STATUSES, subscriptionAccess } from "@/lib/billing";
import { notifyTeam } from "@/lib/notify-team";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

const idOf = (ref: string | { id: string } | null | undefined) => (typeof ref === "string" ? ref : (ref?.id ?? null));

/**
 * Copia para o banco a situação ATUAL da assinatura no Stripe. Busca de novo em vez de confiar no
 * conteúdo do aviso: avisos chegam repetidos e fora de ordem, e assim o resultado é sempre o mesmo.
 * Devolve a banda, ou `null` se a assinatura não é de uma banda do app.
 */
export async function syncSubscription(subscriptionId: string): Promise<string | null> {
  const sub = await getStripe().subscriptions.retrieve(subscriptionId);
  const customerId = idOf(sub.customer);
  const current = customerId ? await prisma.bandSubscription.findUnique({ where: { customerId } }) : null;
  if (!current) return null;

  const same = current.subscriptionId === sub.id;
  // Aviso atrasado de uma assinatura antiga não pode derrubar a que está valendo.
  if (!same && current.subscriptionId && !isManageable(sub.status)) return current.bandId;
  if (!same && isManageable(current.status)) {
    console.error(`[stripe] banda ${current.bandId} com duas assinaturas: ${current.subscriptionId} e ${sub.id}`);
  }

  const item = sub.items.data[0];
  if (!item) throw new Error(`Assinatura ${sub.id} sem itens.`);
  const { accessUntil, nextChargeOn } = subscriptionAccess(
    {
      status: sub.status,
      periodStart: item.current_period_start,
      periodEnd: item.current_period_end,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      cancelAt: sub.cancel_at,
      endedAt: sub.ended_at,
    },
    same ? current.accessUntil : null,
  );
  const cycle = cycleFromInterval(item.price.recurring?.interval);
  const late = isLate(sub.status);
  const becameLate = await prisma.$transaction(async (tx) => {
    // Atrasou agora? Com avisos simultâneos, só o primeiro encontra a situação antiga: um email por atraso.
    const claimed = late
      ? await tx.bandSubscription.updateMany({
          where: { bandId: current.bandId, OR: [{ status: null }, { status: { notIn: LATE_STATUSES } }] },
          data: { status: sub.status },
        })
      : { count: 0 };
    await tx.bandSubscription.update({
      where: { bandId: current.bandId },
      data: { subscriptionId: sub.id, status: sub.status, cycle, accessUntil, nextChargeOn },
    });
    // Assinou: o pedido manual que estava em aberto perdeu o sentido.
    if (accessUntil) {
      await tx.band.update({
        where: { id: current.bandId },
        data: { proRequestedAt: null, proRequestedCycle: null },
      });
    }
    return claimed.count > 0;
  });
  if (becameLate) after(() => notifyTeam(current.bandId, { type: "atraso", cycle, accessUntil }));
  return current.bandId;
}

/** Assinatura a que o aviso se refere; `null` = aviso que não interessa ao app. */
export function subscriptionIdFromEvent(event: Stripe.Event): string | null {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
      return idOf(event.data.object.subscription);
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      return event.data.object.id;
    case "invoice.paid":
    case "invoice.payment_failed":
      return idOf(event.data.object.parent?.subscription_details?.subscription);
    default:
      return null;
  }
}

/** Cliente da banda no Stripe: cria na primeira vez. */
export async function ensureCustomer(band: { id: string; name: string }, email: string | null | undefined): Promise<string> {
  const existing = await prisma.bandSubscription.findUnique({ where: { bandId: band.id }, select: { customerId: true } });
  if (existing) return existing.customerId;
  const customer = await getStripe().customers.create({
    name: band.name,
    ...(email && { email }),
    preferred_locales: ["pt-BR"],
    metadata: { bandId: band.id },
  });
  // Dois administradores ao mesmo tempo: vale o primeiro que gravou.
  const row = await prisma.bandSubscription.upsert({
    where: { bandId: band.id },
    create: { bandId: band.id, customerId: customer.id },
    update: {},
    select: { customerId: true },
  });
  return row.customerId;
}
