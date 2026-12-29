import { after, NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { notifyTeam } from "@/lib/notify-team";
import { isEndingSoon } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { isBillingEnabled } from "@/lib/stripe";
import { proRequestSchema } from "@/lib/validations";

/** Pedido para assinar o Pro, enquanto o Stripe não está configurado. A equipe vê no painel, combina o pagamento e libera (docs/planos.md). */
export const POST = withBand(async (request, { bandId, plan }) => {
  const parsed = await parseBody(request, proRequestSchema);
  if (!parsed.ok) return parsed.response;
  // Com o Stripe ligado, a banda assina e paga pelo app (./checkout).
  if (isBillingEnabled()) return jsonError(409, "Atualize a página para assinar pelo app.");
  // Quem já assina pode pedir a renovação nos últimos dias.
  if (plan.isPro && plan.source === "assinatura" && !isEndingSoon(plan)) return jsonError(409, "A banda já está no Pro.");
  // Pedido repetido mantém a data do primeiro: a equipe atende por ordem de chegada.
  const { count } = await prisma.band.updateMany({
    where: { id: bandId, proRequestedAt: null },
    data: { proRequestedAt: new Date(), proRequestedCycle: parsed.data.cycle },
  });
  if (count > 0) after(() => notifyTeam(bandId, { type: "pedido", cycle: parsed.data.cycle }));
  return NextResponse.json({ ok: true }, { status: 201 });
}, "admin");
