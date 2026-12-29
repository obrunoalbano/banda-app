import "server-only";
import { allowedIds, FREE_LIMITS, type BandPlan } from "@/lib/plans";
import { isManageable, type SubscribeState } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { isBillingEnabled } from "@/lib/stripe";

/** Campos da banda que definem o plano (`resolvePlan`). */
export const PLAN_SELECT = {
  createdAt: true,
  trialEndsOn: true,
  proUntil: true,
  freeAcceptedAt: true,
  subscription: { select: { status: true, accessUntil: true, nextChargeOn: true } },
} as const;

type Plan = Pick<BandPlan, "isPro">;

/** O que o botão "Assinar o Pro" faz nesta banda (pagar, regularizar ou pedir à equipe). */
export async function getSubscribeState(bandId: string): Promise<SubscribeState> {
  const band = await prisma.band.findUniqueOrThrow({
    where: { id: bandId },
    select: { proRequestedAt: true, subscription: { select: { status: true } } },
  });
  const requested = band.proRequestedAt !== null;
  if (!isBillingEnabled()) return { mode: "pedido", requested };
  return { mode: isManageable(band.subscription?.status) ? "regularizar" : "pagar", requested };
}

/** Repertórios que podem ser alterados. `null` = todos (Pro). Os outros abrem só para leitura. */
export async function editableRepertoireIds(bandId: string, plan: Plan): Promise<Set<string> | null> {
  if (plan.isPro) return null;
  const [rows, band] = await Promise.all([
    prisma.repertoire.findMany({ where: { bandId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true } }),
    prisma.band.findUniqueOrThrow({ where: { id: bandId }, select: { freeRepertoireIds: true } }),
  ]);
  return allowedIds(rows.map((r) => r.id), FREE_LIMITS.repertoires, band.freeRepertoireIds);
}

/** A banda no Grátis já tem o máximo de repertórios? */
export async function isRepertoireLimitReached(bandId: string, plan: Plan): Promise<boolean> {
  return !plan.isPro && (await prisma.repertoire.count({ where: { bandId } })) >= FREE_LIMITS.repertoires;
}

/** Abordagens liberadas (as mais antigas, até o limite do Grátis). `null` = todas (Pro). */
export async function enabledOutreachIds(bandId: string, plan: Plan): Promise<Set<string> | null> {
  if (plan.isPro) return null;
  const rows = await prisma.outreachMessage.findMany({
    where: { bandId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: FREE_LIMITS.outreachMessages,
    select: { id: true },
  });
  return new Set(rows.map((r) => r.id));
}

/** O que a banda já criou, para o aviso do teste e para a tela do fim do Pro. */
export async function getPlanUsage(bandId: string) {
  const [shows, venues, users, entries, payouts, deals, epk, repertoires, outreach] = await Promise.all([
    prisma.show.count({ where: { bandId } }),
    prisma.venue.count({ where: { bandId } }),
    prisma.bandMember.count({ where: { bandId } }),
    prisma.financeEntry.count({ where: { bandId } }),
    prisma.financeEntry.groupBy({
      by: ["lineupMemberId"],
      where: { bandId, category: "INTEGRANTES", lineupMemberId: { not: null } },
      _sum: { amountCents: true },
    }),
    prisma.deal.count({ where: { bandId } }),
    prisma.bandEpk.findUnique({
      where: { bandId },
      select: { enabled: true, _count: { select: { photos: true, videos: true, testimonials: true } } },
    }),
    prisma.repertoire.findMany({
      where: { bandId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, name: true, _count: { select: { songs: true } } },
    }),
    prisma.outreachMessage.count({ where: { bandId } }),
  ]);
  return {
    shows,
    venues,
    users,
    entries,
    /** Repasses do cachê já lançados. */
    splitCents: payouts.reduce((sum, p) => sum + (p._sum.amountCents ?? 0), 0),
    splitMembers: payouts.length,
    deals,
    epkEnabled: epk?.enabled ?? false,
    epkPhotos: epk?._count.photos ?? 0,
    epkVideos: epk?._count.videos ?? 0,
    epkTestimonials: epk?._count.testimonials ?? 0,
    repertoires: repertoires.map((r) => ({ id: r.id, name: r.name, songs: r._count.songs })),
    outreach,
  };
}
