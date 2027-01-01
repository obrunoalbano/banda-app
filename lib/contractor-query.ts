import "server-only";
import type { Prisma } from "@/app/generated/prisma/client";
import { CONTRACTOR_REQUESTS } from "@/lib/features";
import { notHiredBy, toBandCard, visibleBandWhere } from "@/lib/contractor-search";
import { mediaUrl } from "@/lib/media-storage";
import { prisma } from "@/lib/prisma";
import { requireContractorId } from "@/lib/session";
import { todayDateOnly } from "@/lib/shows";
import { cache } from "react";

/** Campos do card, já com a contagem de shows futuros e públicos. */
export const bandCardSelect = () =>
  ({
    slug: true,
    name: true,
    state: true,
    city: true,
    types: true,
    publicAgendaEnabled: true,
    logo: { select: { updatedAt: true } },
    epk: { select: { enabled: true, coverPath: true } },
    _count: {
      select: { shows: { where: { isPublic: true, cancelledAt: null, date: { gte: todayDateOnly() } } } },
    },
  }) satisfies Prisma.BandSelect;

export const bandImageUrls = {
  cover: (path: string) => mediaUrl(path, "small"),
  logo: (slug: string, updatedAt: Date) => `/contratante/bandas/${slug}/logo?v=${updatedAt.getTime()}`,
};

export async function searchBands(where: Prisma.BandWhereInput, page: { skip: number; take: number }) {
  const [total, bands] = await Promise.all([
    prisma.band.count({ where }),
    prisma.band.findMany({ where, select: bandCardSelect(), orderBy: [{ name: "asc" }, { id: "asc" }], ...page }),
  ]);
  return { total, bands: bands.map((b) => toBandCard(b, bandImageUrls)) };
}

/** Prévia em Dados da banda: a mesma regra da busca, com a logo pela rota da própria banda. */
export async function getOwnBandCard(bandId: string) {
  const band = await prisma.band.findUnique({ where: { id: bandId }, select: bandCardSelect() });
  return band && toBandCard(band, { ...bandImageUrls, logo: (_slug, at) => `/banda/logo?v=${at.getTime()}` });
}

/** Página da banda para o contratante. `null` = não existe ou não aparece na busca. */
export async function getVisibleBand(slug: string) {
  return prisma.band.findFirst({
    where: { slug: slug.toLowerCase(), ...visibleBandWhere },
    select: {
      id: true,
      slug: true,
      name: true,
      state: true,
      city: true,
      types: true,
      contractorShowPhone: true,
      responsible: true,
      phone: true,
      logo: { select: { updatedAt: true } },
    },
  });
}

/** Fora da busca: bandas já contratadas pela conta (só com o fluxo de pedidos ligado). */
export const searchExclusion = (contractorId: string): Prisma.BandWhereInput =>
  CONTRACTOR_REQUESTS ? notHiredBy(contractorId) : {};

/** Cidades com banda na busca, para o filtro. */
export async function searchCities(contractorId: string, uf: string): Promise<string[]> {
  const rows = await prisma.band.findMany({
    where: { ...visibleBandWhere, ...searchExclusion(contractorId), state: uf },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });
  return rows.flatMap((r) => (r.city ? [r.city] : []));
}

/** Conta logada com as casas (ordem do cadastro). Deduplicada entre o layout e a página. */
export const requireContractor = cache(async () => {
  const id = await requireContractorId();
  const contractor = await prisma.contractor.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      state: true,
      city: true,
      venuesNoticeHiddenAt: true,
      venues: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, state: true, city: true, capacity: true },
      },
    },
  });
  // Casas fazem parte do fluxo de pedidos: escondido, a busca abre na cidade do cadastro.
  return CONTRACTOR_REQUESTS ? contractor : { ...contractor, venues: [] as typeof contractor.venues };
});

const requestSelect = {
  id: true,
  bandName: true,
  band: { select: { slug: true, name: true, contractorSearch: true, disabledAt: true, city: true } },
  eventDate: true,
  eventType: true,
  state: true,
  city: true,
  venueId: true,
  venueName: true,
  venue: { select: { name: true } },
  message: true,
  createdAt: true,
  hiredAt: true,
  hiredDate: true,
  startTime: true,
  endTime: true,
  place: true,
  valueCents: true,
} satisfies Prisma.ContactRequestSelect;

/** Pedidos da conta, sem os removidos (filtro por casa opcional). */
export async function listRequests(contractorId: string, where: Prisma.ContactRequestWhereInput = {}) {
  const rows = await prisma.contactRequest.findMany({
    where: { ...where, contractorId, removedAt: null },
    orderBy: [{ eventDate: "asc" }, { createdAt: "desc" }],
    select: requestSelect,
  });
  return rows.map(({ band, venue, ...r }) => ({
    ...r,
    bandName: band?.name ?? r.bandName,
    venueName: venue?.name ?? r.venueName,
    bandSlug: band && band.contractorSearch && band.city && !band.disabledAt ? band.slug : null,
  }));
}
