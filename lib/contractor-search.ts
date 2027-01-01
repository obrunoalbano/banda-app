/**
 * Busca de bandas do contratante: o que aparece, filtros e textos. Puro, com teste.
 * Ver docs/contratantes.md.
 *
 * REGRA: o contratante só vê banda que escolheu aparecer, com cidade informada e não desativada. Toda
 * consulta parte de `visibleBandWhere`. O plano da banda não muda a posição na lista.
 */
import type { Prisma } from "@/app/generated/prisma/client";
import type { BandType } from "@/app/generated/prisma/enums";
import { BAND_TYPE_LABELS } from "@/lib/band-type";

export const SEARCH_PAGE_SIZE = 24;
export const SEARCH_PATH = "/contratante/buscar";

/** Banda sem cidade, sem telefone ou que desligou a opção não existe para o contratante (a página dá 404). */
export const visibleBandWhere = {
  contractorSearch: true,
  disabledAt: null,
  state: { not: null },
  city: { not: null },
  // O telefone da banda aparece na página dela.
  phone: { not: "" },
} satisfies Prisma.BandWhereInput;

export type SearchFilters = {
  uf?: string;
  cidade?: string;
  tipo?: BandType;
  q?: string;
  /** Casa escolhida em "Buscar para" (só vale se for da conta). */
  casa?: string;
};

type RawParams = Record<string, string | string[] | undefined>;
type Place = { state: string; city: string };
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

/**
 * Query string → filtros. Sem nada na URL a busca abre na cidade da primeira casa ou, sem casas, na do
 * cadastro. Com `uf` na URL (mesmo vazio = todos os estados), vale o que a pessoa escolheu.
 */
export function parseSearchFilters(
  sp: RawParams,
  { home, venues }: { home: Place; venues: ({ id: string } & Place)[] },
): SearchFilters {
  const tipo = one(sp.tipo).toUpperCase();
  const q = one(sp.q).slice(0, 80);
  const rest = {
    ...(tipo in BAND_TYPE_LABELS && { tipo: tipo as BandType }),
    ...(q && { q }),
  };
  const venue = sp.uf === undefined ? (venues.find((v) => v.id === one(sp.casa)) ?? venues[0]) : undefined;
  if (venue) return { uf: venue.state, cidade: venue.city, casa: venue.id, ...rest };
  if (sp.uf === undefined) return { uf: home.state, cidade: home.city, ...rest };

  const uf = one(sp.uf).toUpperCase();
  if (!/^[A-Z]{2}$/.test(uf)) return rest;
  const cidade = one(sp.cidade).slice(0, 120);
  // A casa continua marcada enquanto a cidade escolhida for a dela.
  const casa = venues.find((v) => v.id === one(sp.casa) && v.state === uf && v.city === cidade)?.id;
  return { uf, ...(cidade && { cidade }), ...(casa && { casa }), ...rest };
}

/** Filtros → query string (paginação, voltar da página da banda). `uf` sempre vai: vazio = todos. */
export function searchParams(f: SearchFilters): Record<string, string> {
  return {
    uf: f.uf ?? "",
    ...(f.cidade && { cidade: f.cidade }),
    ...(f.tipo && { tipo: f.tipo }),
    ...(f.q && { q: f.q }),
    ...(f.casa && { casa: f.casa }),
  };
}

export const searchHref = (f: SearchFilters, path: string = SEARCH_PATH) =>
  `${path}?${new URLSearchParams(searchParams(f))}`;

/** Banda com show contratado pela conta sai da busca e fica em Bandas contratadas. */
export const hiredBy = (contractorId: string) =>
  ({ contactRequests: { some: { contractorId, hiredAt: { not: null } } } }) satisfies Prisma.BandWhereInput;
export const notHiredBy = (contractorId: string) =>
  ({ contactRequests: { none: { contractorId, hiredAt: { not: null } } } }) satisfies Prisma.BandWhereInput;

export function buildSearchWhere(f: SearchFilters): Prisma.BandWhereInput {
  return {
    ...visibleBandWhere,
    ...(f.uf && { state: f.uf }),
    ...(f.uf && f.cidade && { city: { equals: f.cidade, mode: "insensitive" } }),
    ...(f.tipo && { types: { has: f.tipo } }),
    ...(f.q && { name: { contains: f.q, mode: "insensitive" } }),
  };
}

/** "Com EPK, 3 shows na agenda". */
export function bandCardInfo({ hasEpk, shows }: { hasEpk: boolean; shows: number }): string {
  const parts = [hasEpk && "Com EPK", shows > 0 && (shows === 1 ? "1 show na agenda" : `${shows} shows na agenda`)];
  return parts.filter(Boolean).join(", ") || "Sem shows na agenda";
}

/** Letra do quadro sem foto: ignora "Banda", "Trio", "Os"… ("Banda Varanda" → "V"). */
export function bandInitial(name: string): string {
  const rest = name.trim().replace(/^(a|o|as|os|banda|grupo|duo|trio|quarteto|quinteto)\s+(?=\S)/i, "");
  return (Array.from(rest)[0] ?? "?").toLocaleUpperCase("pt-BR");
}

/**
 * O que o contratante vê de uma banda na lista (lista fechada, com teste). Cachê, financeiro, Pix, casas,
 * contatos, ensaios e integrantes não entram aqui; EPK e agenda, só se publicados.
 */
export type BandCardData = {
  slug: string;
  name: string;
  state: string;
  city: string;
  types: BandType[];
  imageUrl: string | null;
  /** `cover` = foto do EPK (preenche o quadro); `logo` = inteira, sem cortar. */
  imageKind: "cover" | "logo" | null;
  info: string;
};

export type BandCardSource = {
  slug: string;
  name: string;
  state: string | null;
  city: string | null;
  types: BandType[];
  publicAgendaEnabled: boolean;
  logo: { updatedAt: Date } | null;
  epk: { enabled: boolean; coverPath: string | null } | null;
  _count: { shows: number };
};

export function toBandCard(
  band: BandCardSource,
  urls: { cover: (path: string) => string; logo: (slug: string, updatedAt: Date) => string },
): BandCardData {
  const hasEpk = !!band.epk?.enabled;
  const cover = hasEpk && band.epk?.coverPath ? urls.cover(band.epk.coverPath) : null;
  const logo = !cover && band.logo ? urls.logo(band.slug, band.logo.updatedAt) : null;
  return {
    slug: band.slug,
    name: band.name,
    state: band.state ?? "",
    city: band.city ?? "",
    types: band.types,
    imageUrl: cover ?? logo,
    imageKind: cover ? "cover" : logo ? "logo" : null,
    info: bandCardInfo({ hasEpk, shows: band.publicAgendaEnabled ? band._count.shows : 0 }),
  };
}
