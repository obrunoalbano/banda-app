import { NextResponse } from "next/server";
import { jsonError, withBand } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import { getPortalConfigurationId, getStripe, isBillingEnabled } from "@/lib/stripe";

/** Portal do Stripe: trocar a forma de pagamento, ver recibos e cancelar. Devolve `{ url }`. */
export const POST = withBand(async (_request, { bandId }) => {
  if (!isBillingEnabled()) return jsonError(503, "O pagamento pelo app ainda não está disponível.");
  const subscription = await prisma.bandSubscription.findUnique({
    where: { bandId },
    select: { customerId: true, subscriptionId: true },
  });
  if (!subscription?.subscriptionId) return jsonError(404, "A banda ainda não tem uma assinatura.");
  try {
    const [configuration, base] = await Promise.all([getPortalConfigurationId(), getPublicBaseUrl()]);
    const session = await getStripe().billingPortal.sessions.create({
      customer: subscription.customerId,
      locale: "pt-BR",
      return_url: `${base}/banda/plano/retorno`,
      ...(configuration && { configuration }),
    });
    return NextResponse.json({ url: session.url }, { status: 201 });
  } catch (error) {
    console.error("[stripe] portal:", error instanceof Error ? error.message : error);
    return jsonError(502, "Não foi possível abrir a assinatura agora. Tente de novo em alguns minutos.");
  }
}, "admin");
