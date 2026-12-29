import "server-only";
import { cache } from "react";
import type { Prisma } from "@/app/generated/prisma/client";
import { attentionList, bandsByPlanGroup, planTotals } from "@/lib/admin-overview";
import { OUTREACH_LIMITS } from "@/lib/outreach";
import { PLAN_SELECT } from "@/lib/plan-query";
import { prisma } from "@/lib/prisma";
import { todayDateOnly } from "@/lib/shows";
import { reverifyCutoff } from "@/lib/stages";

const LATEST_BANDS = 5;
const NEW_BAND_DAYS = 30;

/** Palcos publicados sem verificação recente. */
export function reverifyWhere(now: Date = new Date()): Prisma.StageWhereInput {
  return { status: "PUBLISHED", OR: [{ verifiedAt: null }, { verifiedAt: { lt: reverifyCutoff(now) } }] };
}

/**
 * Pendências e números dos planos das bandas ativas. Uma consulta por request (`cache`): o layout
 * do painel usa a contagem no menu, a visão geral usa a lista e a lista de bandas filtra pelo plano.
 */
export const getBandsOverview = cache(async () => {
  const now = new Date();
  const today = todayDateOnly(now);
  const bands = await prisma.band.findMany({
    where: { disabledAt: null },
    select: {
      id: true,
      name: true,
      phone: true,
      proRequestedAt: true,
      proRequestedCycle: true,
      ...PLAN_SELECT,
      subscription: {
        select: {
          ...PLAN_SELECT.subscription.select,
          subscriptionId: true,
          cycle: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });
  const newSince = now.getTime() - NEW_BAND_DAYS * 24 * 60 * 60 * 1000;
  return {
    attention: attentionList(bands, today, now),
    totals: planTotals(bands, today),
    planGroups: bandsByPlanGroup(bands, today),
    bands: bands.length,
    newBands: bands.filter((b) => b.createdAt.getTime() >= newSince).length,
  };
});

/**
 * Bandas mais novas e se já usam o app. Só CONTAGENS, reduzidas a sim/não: o painel administra contas,
 * não o conteúdo delas (docs/admin.md).
 */
export async function getLatestBands() {
  const rows = await prisma.band.findMany({
    where: { disabledAt: null },
    orderBy: { createdAt: "desc" },
    take: LATEST_BANDS,
    select: {
      id: true,
      name: true,
      createdAt: true,
      epk: { select: { bandId: true } },
      _count: {
        select: {
          venues: true,
          shows: true,
          rehearsals: true,
          repertoires: true,
          financeEntries: true,
          deals: true,
          outreachMessages: true,
          lineup: true,
        },
      },
    },
  });
  return rows.map(({ _count, epk, ...band }) => ({
    ...band,
    inUse: epk !== null || Object.values(_count).some((n) => n > 0),
  }));
}

export async function getPlatformStatus() {
  const where = reverifyWhere();
  const [ai, toReverify, toReverifyInFlow, neverSignedIn] = await Promise.all([
    prisma.aiUsage.aggregate({ where: { day: todayDateOnly() }, _sum: { count: true } }),
    prisma.stage.count({ where }),
    prisma.stage.count({ where: { ...where, deals: { some: {} } } }),
    prisma.user.count({ where: { mustChangePassword: true, lastLoginAt: null, disabledAt: null } }),
  ]);
  return {
    aiToday: ai._sum.count ?? 0,
    aiLimit: OUTREACH_LIMITS.aiPerDayApp,
    toReverify,
    toReverifyInFlow,
    neverSignedIn,
  };
}
