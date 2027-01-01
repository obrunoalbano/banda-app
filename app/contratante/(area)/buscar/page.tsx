import { BandCard } from "@/components/contractor/BandCard";
import { SearchFilters } from "@/components/contractor/SearchFilters";
import { VenuesNotice } from "@/components/contractor/VenuesNotice";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/Button";
import { chipClass } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { pageArgs, Pagination, parsePage } from "@/components/ui/Pagination";
import { containerClass, linkClass } from "@/components/ui/styles";
import { requireContractor, searchBands, searchCities, searchExclusion } from "@/lib/contractor-query";
import {
  buildSearchWhere,
  hiredBy,
  parseSearchFilters,
  SEARCH_PAGE_SIZE,
  SEARCH_PATH,
  searchHref,
  searchParams as toParams,
} from "@/lib/contractor-search";
import { CONTRACTOR_REQUESTS } from "@/lib/features";
import { formatInteger } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Buscar bandas" };

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function BuscarBandasPage({ searchParams }: PageProps) {
  const [contractor, sp] = await Promise.all([requireContractor(), searchParams]);
  const { venues } = contractor;
  const filters = parseSearchFilters(sp, { home: contractor, venues });
  const page = parsePage(sp.pagina);
  const header = (
    <PageHeader
      title="Buscar bandas"
      description={
        venues.length
          ? "Escolha a casa e veja as bandas da mesma cidade."
          : "Começa pela cidade do seu cadastro. Mude se o evento for em outro lugar."
      }
    />
  );

  // A lista de bandas é o ativo do produto: limita varredura por conta.
  if (!rateLimit(`contractor-search:${contractor.id}`, RATE_LIMITS.contractorSearch).ok) {
    return (
      <div className={containerClass}>
        {header}
        <Alert>Muitas buscas em pouco tempo. Aguarde alguns minutos e tente de novo.</Alert>
      </div>
    );
  }

  const where = buildSearchWhere(filters);
  const [cities, { total, bands }, hired] = await Promise.all([
    filters.uf ? searchCities(contractor.id, filters.uf) : [],
    searchBands({ AND: [where, searchExclusion(contractor.id)] }, pageArgs(page, SEARCH_PAGE_SIZE)),
    CONTRACTOR_REQUESTS ? prisma.band.count({ where: { AND: [where, hiredBy(contractor.id)] } }) : 0,
  ]);
  const wholeState = filters.cidade ? searchHref({ ...filters, cidade: undefined, casa: undefined }) : null;
  const canClear = !!(filters.tipo || filters.q || (filters.uf && !filters.cidade));

  return (
    <div className={containerClass}>
      {header}
      {venues.length ? (
        <nav aria-labelledby="buscar-para" className="mb-6">
          <p id="buscar-para" className="mb-2 text-sm font-medium text-fg">
            Buscar para
          </p>
          <ul className="flex flex-wrap gap-2">
            {venues.map((v) => {
              const active = filters.casa === v.id;
              return (
                <li key={v.id}>
                  <Link
                    href={searchHref({ ...filters, uf: v.state, cidade: v.city, casa: v.id })}
                    aria-current={active ? "true" : undefined}
                    className={chipClass(active)}
                  >
                    {v.name} ({v.city})
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                href={searchHref({ tipo: filters.tipo, q: filters.q })}
                aria-current={filters.casa ? undefined : "true"}
                className={chipClass(!filters.casa)}
              >
                Outra cidade
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
      <SearchFilters filters={filters} cities={cities} action={SEARCH_PATH} />
      {CONTRACTOR_REQUESTS && !venues.length && !contractor.venuesNoticeHiddenAt ? <VenuesNotice /> : null}

      <div className="my-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <p className="tabular text-sm text-fg-muted" aria-live="polite">
          {total === 1 ? "1 banda" : `${formatInteger(total)} bandas`}
          {hired ? (
            <>
              {hired === 1 ? " e mais 1 que você já contratou. " : ` e mais ${formatInteger(hired)} que você já contratou. `}
              <Link href="/contratante/contratadas" className={linkClass}>
                Ver contratadas
              </Link>
            </>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2">
          {canClear ? (
            <ButtonLink href={searchHref({})} variant="ghost">
              Limpar filtros
            </ButtonLink>
          ) : null}
          {wholeState ? (
            <ButtonLink href={wholeState} variant="secondary">
              Ver todo o estado
            </ButtonLink>
          ) : null}
        </div>
      </div>

      {bands.length ? (
        <>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {bands.map((band) => (
              <li key={band.slug} className="flex">
                <BandCard band={band} href={searchHref(filters, `/contratante/bandas/${band.slug}`)} />
              </li>
            ))}
          </ul>
          <Pagination
            page={page}
            total={total}
            pageSize={SEARCH_PAGE_SIZE}
            basePath={SEARCH_PATH}
            searchParams={toParams(filters)}
          />
        </>
      ) : (
        <EmptyState
          icon={SearchIcon}
          title="Nenhuma banda com esses filtros"
          description="Veja o estado inteiro ou tire o tipo da banda."
        />
      )}
    </div>
  );
}
