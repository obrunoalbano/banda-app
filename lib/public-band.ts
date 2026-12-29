import { PLAN_SELECT } from "@/lib/plan-query";
import { resolvePlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { todayDateOnly } from "@/lib/shows";
import { cache } from "react";

export type PublicBand = {
  name: string;
  slug: string;
  publicAgendaEnabled: boolean;
  leadFormEnabled: boolean;
  /** Marca do app nas páginas públicas (plano Grátis). */
  showBrand: boolean;
};

/**
 * Dados públicos mínimos da banda (nome, slug e o que está ativo). `null` se o slug não existe ou a banda está desativada.
 * Deduplicado por request (página + generateMetadata).
 */
export const getPublicBand = cache(async function getPublicBand(slug: string): Promise<PublicBand | null> {
  const band = await prisma.band.findUnique({
    where: { slug: slug.toLowerCase(), disabledAt: null },
    select: { name: true, slug: true, publicAgendaEnabled: true, leadFormEnabled: true, ...PLAN_SELECT },
  });
  if (!band) return null;
  const { name, publicAgendaEnabled, leadFormEnabled } = band;
  return {
    name,
    slug: band.slug,
    publicAgendaEnabled,
    leadFormEnabled,
    showBrand: !resolvePlan(band, todayDateOnly()).isPro,
  };
});
