import "server-only";
import type { OutreachValues } from "@/lib/outreach";
import { prisma } from "@/lib/prisma";
import { getPublicBaseUrl } from "@/lib/public-base-url";

export type OutreachItem = { id: string; name: string; body: string };

/** Abordagens da banda, em ordem alfabética. */
export function getOutreachMessages(bandId: string): Promise<OutreachItem[]> {
  return prisma.outreachMessage.findMany({
    where: { bandId },
    orderBy: [{ name: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, body: true },
  });
}

/** Valores dos campos que não dependem da casa. `epk` vazio = EPK não publicado (o link daria 404). */
export async function getOutreachBandValues(bandId: string): Promise<OutreachValues & { banda: string; epk: string | null }> {
  const [band, baseUrl] = await Promise.all([
    prisma.band.findUniqueOrThrow({
      where: { id: bandId },
      select: { name: true, slug: true, epk: { select: { enabled: true } } },
    }),
    getPublicBaseUrl(),
  ]);
  return { banda: band.name, epk: band.epk?.enabled ? `${baseUrl}/b/${band.slug}/epk` : null };
}
