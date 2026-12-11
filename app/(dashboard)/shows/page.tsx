import { ShowPaymentBadge } from "@/components/ShowPaymentBadge";
import { ShowsFilterForm } from "@/components/ShowsFilterForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination, pageArgs, parsePage } from "@/components/ui/Pagination";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { AddIcon, ShowIcon } from "@/components/ui/icons";
import { SegmentedLinks } from "@/components/ui/SegmentedLinks";
import { containerClass, linkClass } from "@/components/ui/styles";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { isShowOverdue } from "@/lib/finance";
import { formatDateOnlyWeekday } from "@/lib/format";
import { formatCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import { todayDateOnly } from "@/lib/shows";
import {
  currentYearMonthUtc,
  groupYearMonths,
  monthBoundsUtc,
  padMonth,
  yearBoundsUtc,
  type YearMonth,
} from "@/lib/show-calendar-aggregates";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Shows" };

type PageProps = {
  searchParams: Promise<{
    casaId?: string;
    ano?: string;
    mes?: string;
    pagina?: string;
    quando?: string;
  }>;
};

function parseMesQuery(raw: string | undefined): number | null {
  if (typeof raw !== "string") return null;
  const n = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(n) || n < 1 || n > 12) return null;
  return n;
}

/** Pares (ano, mês) distintos — agregado no banco em vez de trazer todas as datas. */
function fetchShowYearMonths(bandId: string) {
  return prisma.$queryRaw<YearMonth[]>`
    SELECT DISTINCT
      EXTRACT(YEAR FROM "date")::int AS "year",
      EXTRACT(MONTH FROM "date")::int AS "month"
    FROM "Show"
    WHERE "bandId" = ${bandId}
  `;
}

export default async function ShowsPage({ searchParams }: PageProps) {
  const { bandId, access } = await requireBandModule("administrativo");
  const canEdit = canAccess(access, "administrativo", "edit");
  const sp = await searchParams;
  const casaIdFilter = typeof sp.casaId === "string" ? sp.casaId.trim() : "";
  const anoRaw = typeof sp.ano === "string" ? sp.ano.trim() : "";
  const anoNum = /^\d{4}$/.test(anoRaw) ? Number.parseInt(anoRaw, 10) : null;
  const mesNum = parseMesQuery(sp.mes);
  const page = parsePage(sp.pagina);
  // Sem filtro de período: "Próximos" (padrão, do mais perto para o mais longe) ou "Anteriores" (mais recente primeiro).
  const quando = sp.quando === "anteriores" ? "anteriores" : "proximos";

  const [venues, yearMonths] = await Promise.all([
    prisma.venue.findMany({
      where: { bandId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    fetchShowYearMonths(bandId),
  ]);

  const { years, monthsByYear } = groupYearMonths(yearMonths);
  const hasShows = years.length > 0;

  const effectiveAno = anoNum !== null && years.includes(anoNum) ? anoNum : null;
  const effectiveMes =
    effectiveAno !== null && mesNum !== null && (monthsByYear.get(effectiveAno)?.includes(mesNum) ?? false)
      ? mesNum
      : null;

  const dateWhere =
    effectiveAno === null
      ? undefined
      : effectiveMes !== null
        ? monthBoundsUtc(effectiveAno, effectiveMes)
        : yearBoundsUtc(effectiveAno);

  const today = todayDateOnly();
  const now = currentYearMonthUtc();
  const shortcutParams = new URLSearchParams({
    ...(casaIdFilter && { casaId: casaIdFilter }),
    ano: String(now.year),
    mes: padMonth(now.month),
  });

  const baseWhere = {
    bandId,
    ...(casaIdFilter ? { venueId: casaIdFilter } : {}),
  };
  const upcomingWhere = { ...baseWhere, date: { gte: today } };
  const pastWhere = { ...baseWhere, date: { lt: today } };
  const where = dateWhere ? { ...baseWhere, date: dateWhere } : quando === "anteriores" ? pastWhere : upcomingWhere;
  const newestFirst = !dateWhere && quando === "anteriores";

  const [filteredTotal, shows, upcomingCount, pastCount] = hasShows
    ? await Promise.all([
        prisma.show.count({ where }),
        prisma.show.findMany({
          where,
          select: {
            id: true,
            date: true,
            time: true,
            cacheCents: true,
            paymentStatus: true,
            paymentDueDate: true,
            cancelledAt: true,
            privateCity: true,
            privateState: true,
            venue: { select: { name: true, city: true, state: true } },
          },
          orderBy: newestFirst ? [{ date: "desc" }, { time: "desc" }] : [{ date: "asc" }, { time: "asc" }],
          ...pageArgs(page),
        }),
        dateWhere ? null : prisma.show.count({ where: upcomingWhere }),
        dateWhere ? null : prisma.show.count({ where: pastWhere }),
      ])
    : [0, [], null, null];

  const defaultAno = effectiveAno !== null ? String(effectiveAno) : "";
  const defaultMes = effectiveMes !== null ? padMonth(effectiveMes) : "";
  const filterParams: Record<string, string> = {
    ...(casaIdFilter && { casaId: casaIdFilter }),
    ...(defaultAno && { ano: defaultAno }),
    ...(defaultMes && { mes: defaultMes }),
    ...(!dateWhere && quando === "anteriores" && { quando }),
  };
  const quandoHref = (q: "proximos" | "anteriores") => {
    const params = new URLSearchParams({
      ...(casaIdFilter && { casaId: casaIdFilter }),
      ...(q === "anteriores" && { quando: q }),
    });
    return params.size ? `/shows?${params}` : "/shows";
  };

  return (
    <div className={containerClass}>
      <PageHeader
        title="Shows"
        description="Os próximos shows aparecem primeiro. Para ver um mês ou ano inteiro, use os filtros."
        actions={
          canEdit ? (
            <ButtonLink href="/shows/nova" icon={AddIcon}>
              Novo show
            </ButtonLink>
          ) : null
        }
      />

      {hasShows && (
        <ShowsFilterForm
          key={`${casaIdFilter}-${defaultAno}-${defaultMes}`}
          venues={venues}
          years={years}
          monthsByYear={Object.fromEntries(monthsByYear)}
          defaultVenueId={casaIdFilter}
          defaultAno={defaultAno}
          defaultMes={defaultMes}
          mesShortcutHref={`/shows?${shortcutParams.toString()}`}
        />
      )}

      {hasShows && !dateWhere ? (
        <SegmentedLinks
          label="Período dos shows"
          options={[
            {
              href: quandoHref("proximos"),
              label: "Próximos",
              count: upcomingCount ?? 0,
              current: quando === "proximos",
            },
            {
              href: quandoHref("anteriores"),
              label: "Anteriores",
              count: pastCount ?? 0,
              current: quando === "anteriores",
            },
          ]}
        />
      ) : null}

      {!hasShows ? (
        <EmptyState
          icon={ShowIcon}
          title="Nenhum show cadastrado"
          description="Registre seus shows em casas ou eventos particulares para controlar cachê e pagamento."
          action={
            canEdit
              ? {
                  href: "/shows/nova",
                  label: "Cadastrar o primeiro show",
                  primary: true,
                }
              : undefined
          }
        />
      ) : shows.length === 0 && !dateWhere && !casaIdFilter && quando === "proximos" ? (
        <EmptyState
          icon={ShowIcon}
          title="Nenhum show marcado daqui para frente"
          description="Os shows que já aconteceram estão em Anteriores."
          action={
            canEdit
              ? { href: "/shows/nova", label: "Cadastrar show", primary: true }
              : { href: quandoHref("anteriores"), label: "Ver anteriores" }
          }
        />
      ) : shows.length === 0 ? (
        <EmptyState title="Nenhum show corresponde aos filtros" action={{ href: "/shows", label: "Limpar filtros" }} />
      ) : (
        <>
          <Table
            caption="Shows"
            headers={[
              { label: "Data" },
              { label: "Casa" },
              { label: "Cidade" },
              { label: "Cachê" },
              { label: "Pagamento" },
              { label: "Ações", align: "right" },
            ]}
          >
            {shows.map((show) => {
              const city = show.venue?.city ?? show.privateCity;
              const state = show.venue?.state ?? show.privateState;
              return (
                <Tr key={show.id}>
                  <Td label="Data" strong numeric>
                    <span className="whitespace-nowrap">{formatDateOnlyWeekday(show.date)}</span>
                    <span className="font-normal text-fg-muted"> · {show.time}</span>
                  </Td>
                  <Td label="Casa" strong>
                    <RowLink href={`/shows/${show.id}`}>{show.venue?.name ?? "Evento Particular"}</RowLink>
                    {show.cancelledAt ? (
                      <span className="ml-2 align-middle">
                        <Badge tone="danger">Cancelado</Badge>
                      </span>
                    ) : null}
                  </Td>
                  <Td label="Cidade">{city ? `${city}${state ? `/${state}` : ""}` : null}</Td>
                  <Td label="Cachê" numeric>
                    {formatCents(show.cacheCents)}
                  </Td>
                  <Td label="Pagamento">
                    <ShowPaymentBadge status={show.paymentStatus} overdue={isShowOverdue(show, today)} />
                  </Td>
                  <Td label="Ações" align="right" cardHidden>
                    <Link href={`/shows/${show.id}`} className={linkClass} tabIndex={-1}>
                      Detalhes
                    </Link>
                  </Td>
                </Tr>
              );
            })}
          </Table>
          <Pagination page={page} total={filteredTotal} basePath="/shows" searchParams={filterParams} />
        </>
      )}
    </div>
  );
}
