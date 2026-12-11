import { FinanceEntryStatusBadge } from "@/components/FinanceEntryStatusBadge";
import { SetlistSongs } from "@/components/repertoire/SetlistSongs";
import { ShareRepertoireButton } from "@/components/repertoire/ShareRepertoireButton";
import { getBandLogoUrl } from "@/lib/band-logo-query";
import { orderSetlistSongs } from "@/lib/repertoire";
import { ShowPaymentBadge } from "@/components/ShowPaymentBadge";
import { Card } from "@/components/ui/Card";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { entryStatus, isShowOverdue, showDueDate, showResultCents } from "@/lib/finance";
import { FINANCE_CATEGORY_LABELS, FINANCE_TYPE_LABELS } from "@/lib/finance-categories";
import { entryMoneySelect } from "@/lib/finance-query";
import { todayDateOnly } from "@/lib/shows";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { DetailItem, DetailList, ExternalLink } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { AddIcon, EditIcon } from "@/components/ui/icons";
import { containerClass, linkClass } from "@/components/ui/styles";
import { formatDateOnly, formatDateOnlyLong } from "@/lib/format";
import { formatCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Show" };
import { notFound } from "next/navigation";

type PageProps = { params: Promise<{ id: string }> };

export default async function ShowDetalhePage({ params }: PageProps) {
  const { bandId, bandName, access } = await requireBandModule("administrativo");
  const canEdit = canAccess(access, "administrativo", "edit");
  // Lançamentos do show são do módulo Financeiro (o cachê é do show e aparece para quem vê Shows).
  const canSeeFinance = canAccess(access, "financeiro");
  const canEditFinance = canAccess(access, "financeiro", "edit");
  const logoUrl = await getBandLogoUrl(bandId);
  const { id } = await params;
  const show = await prisma.show.findFirst({
    where: { id, bandId },
    include: {
      venue: { select: { id: true, name: true, city: true, state: true } },
      repertoire: {
        select: {
          id: true,
          name: true,
          songs: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              title: true,
              artists: true,
              spotifyUrl: true,
              imageUrl: true,
              durationMs: true,
              notes: true,
            },
          },
        },
      },
      financeEntries: {
        select: entryMoneySelect,
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      },
    },
  });
  if (!show) notFound();

  const today = todayDateOnly();
  const overdue = isShowOverdue(show, today);
  const entries = show.financeEntries;

  const title = show.venue?.name ?? "Evento Particular";
  const date = formatDateOnly(show.date);
  const setlist = show.repertoire ? orderSetlistSongs(show.repertoire.songs, show.songOrder) : [];

  return (
    <div className={containerClass}>
      <PageHeader
        title={title}
        description={`${formatDateOnlyLong(show.date)} às ${show.time}`}
        back={{ href: "/shows", label: "Voltar à listagem" }}
        actions={
          canEdit ? (
            <ButtonLink href={`/shows/${show.id}/editar`} icon={EditIcon}>
              Alterar
            </ButtonLink>
          ) : null
        }
      >
        {show.cancelledAt ? <Badge tone="danger">Cancelado</Badge> : null}
      </PageHeader>

      <DetailList>
        {show.eventName ? (
          <DetailItem label="Nome do evento" wide>
            {show.eventName}
          </DetailItem>
        ) : null}
        <DetailItem label="Casa de show" wide>
          {show.venue ? (
            <Link href={`/casas/${show.venue.id}`} className={linkClass}>
              {show.venue.name}
            </Link>
          ) : (
            "Evento Particular"
          )}
        </DetailItem>
        <DetailItem label="Cidade">
          {[show.venue?.city ?? show.privateCity, show.venue?.state ?? show.privateState].filter(Boolean).join("/")}
        </DetailItem>
        <DetailItem label="Cachê" numeric>
          {show.cacheCents != null ? formatCents(show.cacheCents) : null}
        </DetailItem>
        {show.privateEventDetails && (
          <DetailItem label="Detalhes do evento particular" wide preserveLines>
            {show.privateEventDetails}
          </DetailItem>
        )}
        <DetailItem label="Status de pagamento">
          <ShowPaymentBadge status={show.paymentStatus} overdue={overdue} />
        </DetailItem>
        {show.paymentStatus === "PAGO" ? (
          <DetailItem label="Recebido em" numeric>
            {show.paidAt ? formatDateOnly(show.paidAt) : null}
          </DetailItem>
        ) : (
          <DetailItem label="Vencimento do cachê" numeric>
            {formatDateOnly(showDueDate(show))}
            {show.paymentDueDate ? null : <span className="text-fg-subtle"> (data do show)</span>}
          </DetailItem>
        )}
        <DetailItem label="Repertório">
          {show.repertoire ? (
            <Link href={`/repertorios/${show.repertoire.id}`} className={linkClass}>
              {show.repertoire.name}
            </Link>
          ) : (
            "Sem repertório"
          )}
        </DetailItem>
        <DetailItem label="Agenda pública">
          {show.isPublic ? <Badge tone="info">Visível</Badge> : <Badge>Oculto</Badge>}
        </DetailItem>
        <DetailItem label="Ingressos">
          {show.ticketUrl ? (
            <ExternalLink href={show.ticketUrl}>{show.ticketUrl.replace(/^https?:\/\//, "")}</ExternalLink>
          ) : null}
        </DetailItem>
      </DetailList>

      {show.repertoire ? (
        <section className="mt-8" aria-labelledby="musicas-show">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="musicas-show" className="text-base font-semibold text-fg">
              Músicas do show{" "}
              <span className="font-normal text-fg-subtle">
                ({setlist.length} · repertório {show.repertoire.name})
              </span>
            </h2>
            {setlist.length ? (
              <ShareRepertoireButton
                bandName={bandName}
                logoUrl={logoUrl}
                eventName={show.eventName}
                name={show.repertoire.name}
                description={`Show: ${title} · ${date} às ${show.time}`}
                songs={setlist}
              />
            ) : null}
          </div>
          <SetlistSongs
            noun="show"
            orderEndpoint={`/api/shows/${show.id}/songs`}
            songs={setlist}
            repertoireOrder={show.repertoire.songs.map((s) => s.id)}
            customOrder={show.songOrder.length > 0}
            canEdit={canEdit}
          />
        </section>
      ) : null}

      {canSeeFinance ? (
        <Card
          title="Financeiro do show"
          description="Despesas e receitas extras deste show. O resultado entra na visão geral do Financeiro."
          className="mt-8"
          actions={
            canEditFinance ? (
              <>
                <ButtonLink
                  href={`/financeiro/lancamentos/nova?showId=${show.id}&tipo=RECEITA`}
                  variant="secondary"
                  size="sm"
                  icon={AddIcon}
                >
                  Receita
                </ButtonLink>
                <ButtonLink
                  href={`/financeiro/lancamentos/nova?showId=${show.id}&tipo=DESPESA`}
                  variant="secondary"
                  size="sm"
                  icon={AddIcon}
                >
                  Despesa
                </ButtonLink>
              </>
            ) : null
          }
        >
          {entries.length === 0 ? (
            <p className="text-sm text-fg-muted">
              Nenhuma despesa lançada. Adicione transporte, som, freelancer… para ver quanto o show rendeu de verdade.
            </p>
          ) : (
            <Table
              caption="Lançamentos do show"
              headers={[{ label: "Descrição" }, { label: "Categoria" }, { label: "Valor" }, { label: "Situação" }]}
            >
              {entries.map((e) => (
                <Tr key={e.id}>
                  <Td label="Descrição" strong>
                    {canEditFinance ? (
                      <RowLink href={`/financeiro/lancamentos/${e.id}/editar`}>{e.description}</RowLink>
                    ) : (
                      e.description
                    )}
                  </Td>
                  <Td label="Categoria">
                    {FINANCE_TYPE_LABELS[e.type]} · {FINANCE_CATEGORY_LABELS[e.category]}
                  </Td>
                  <Td label="Valor" numeric>
                    <span
                      className={`whitespace-nowrap ${e.type === "DESPESA" ? "text-danger-fg" : "text-success-fg"}`}
                    >
                      {e.type === "DESPESA" ? "−" : "+"} {formatCents(e.amountCents)}
                    </span>
                  </Td>
                  <Td label="Situação">
                    <FinanceEntryStatusBadge status={entryStatus(e, today)} />
                  </Td>
                </Tr>
              ))}
            </Table>
          )}
          <dl className="mt-4 flex flex-wrap items-baseline justify-end gap-x-6 gap-y-1 border-t border-line pt-4 text-sm">
            <div className="flex gap-2">
              <dt className="text-fg-muted">Cachê</dt>
              <dd className="tabular text-fg">
                {show.cancelledAt ? "— (cancelado)" : formatCents(show.cacheCents ?? 0)}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-medium text-fg">Resultado</dt>
              <dd
                className={`tabular font-semibold ${showResultCents(show, entries) < 0 ? "text-danger-fg" : "text-fg"}`}
              >
                {formatCents(showResultCents(show, entries))}
              </dd>
            </div>
          </dl>
        </Card>
      ) : null}

      {canEdit ? (
        <DangerZone
          title="Remover show"
          description="Os lançamentos do show continuam no Financeiro, sem show vinculado. Esta ação não pode ser desfeita."
        >
          <ConfirmDeleteButton
            successMessage="Show removido."
            endpoint={`/api/shows/${show.id}`}
            redirectTo="/shows"
            itemLabel={`o show "${title} - ${date}"`}
          />
        </DangerZone>
      ) : null}
    </div>
  );
}
