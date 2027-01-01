import { FinanceEntryStatusBadge } from "@/components/FinanceEntryStatusBadge";
import { SetlistSongs } from "@/components/repertoire/SetlistSongs";
import { ShareRepertoireButton } from "@/components/repertoire/ShareRepertoireButton";
import { getBandLogoUrl } from "@/lib/band-logo-query";
import { orderSetlistSongs } from "@/lib/repertoire";
import { ShowPaymentBadge } from "@/components/ShowPaymentBadge";
import { Card } from "@/components/ui/Card";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { entryStatus, isShowOverdue, showDueDate, showResultCents } from "@/lib/finance";
import { FINANCE_CATEGORY_LABELS, FINANCE_TYPE_LABELS } from "@/lib/finance-categories";
import { entryMoneySelect } from "@/lib/finance-query";
import { showHasStarted, todayDateOnly } from "@/lib/shows";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { DetailItem, DetailList, ExternalLink } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { AddIcon, EditIcon, WhatsappIcon } from "@/components/ui/icons";
import { containerClass, linkClass } from "@/components/ui/styles";
import { formatDateOnly, formatDateOnlyLong, formatDateTimeShort } from "@/lib/format";
import { Alert } from "@/components/ui/Alert";
import { LineupPayoutButton } from "@/components/LineupPayoutButton";
import { SplitToggleButton } from "@/components/SplitToggleButton";
import { cacheSplit } from "@/lib/lineup";
import { formatPixKey, PIX_KEY_TYPE_LABELS, pixKeyForCopy } from "@/lib/pix";
import { listLineup } from "@/lib/lineup-query";
import { formatCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/permissions";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import { reviewRequestText } from "@/lib/reviews";
import { requireBandModule } from "@/lib/session";
import { showReviewUrl } from "@/lib/show-review-link";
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
  const canEditConfig = canAccess(access, "configuracoes", "edit");
  const { id } = await params;
  const [logoUrl, lineup] = await Promise.all([
    getBandLogoUrl(bandId),
    // Divisão do cachê entre os integrantes (Dados da banda): parte do Financeiro.
    canSeeFinance ? listLineup(bandId) : Promise.resolve([]),
  ]);
  const show = await prisma.show.findFirst({
    where: { id, bandId },
    include: {
      venue: { select: { id: true, name: true, city: true, state: true } },
      review: { select: { createdAt: true, quote: true } },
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

  const reviewUrl = showReviewUrl(await getPublicBaseUrl(), show.id);
  const today = todayDateOnly();
  const overdue = isShowOverdue(show, today);
  const entries = show.financeEntries;
  const cacheCents = show.cancelledAt ? 0 : (show.cacheCents ?? 0);
  // Quem não fez este show fica fora da divisão (a parte volta para a banda).
  const split = cacheSplit(cacheCents, lineup, show.splitExcludedIds);
  // Repasse pago por integrante = lançamento INTEGRANTES pago, ligado ao show e ao integrante.
  const paidByMember = new Map<string, { cents: number; paidAt: Date }>();
  for (const e of entries) {
    if (e.category === "INTEGRANTES" && e.paidAt && e.lineupMemberId) {
      const previous = paidByMember.get(e.lineupMemberId);
      paidByMember.set(e.lineupMemberId, { cents: (previous?.cents ?? 0) + e.amountCents, paidAt: e.paidAt });
    }
  }
  const lineupById = new Map(lineup.map((m) => [m.id, m]));
  const payableRows = split.rows.filter((r) => r.amountCents > 0);
  const paidCount = payableRows.filter((r) => paidByMember.has(r.id)).length;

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

      {canEdit && showHasStarted(show) ? (
        <Card
          title="Avaliação do contratante"
          collapseId="show:avaliacao"
          description="Envie o link para quem contratou o show. A nota entra na avaliação geral da banda, no Início. Vocês escolhem o que aparece no EPK."
          className="mt-8"
          actions={show.review ? <Badge tone="success">Recebida</Badge> : null}
        >
          {show.review ? (
            <p className="text-sm text-fg-muted">
              Recebida em {formatDateTimeShort(show.review.createdAt)}.{" "}
              {show.review.quote && canAccess(access, "marketing", "edit") ? (
                <Link href="/epk#depoimentos" className={linkClass}>
                  Ver depoimento
                </Link>
              ) : null}
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              <ButtonLink
                href={`https://wa.me/?text=${encodeURIComponent(reviewRequestText({ band: bandName, date, url: reviewUrl }))}`}
                icon={WhatsappIcon}
                variant="secondary"
                target="_blank"
                rel="noopener noreferrer"
              >
                Enviar no WhatsApp
              </ButtonLink>
              <CopyButton text={reviewUrl} label="Copiar link" size="md" />
            </div>
          )}
        </Card>
      ) : null}

      {show.repertoire ? (
        <CollapsibleSection
          bare
          collapseId="show:musicas"
          className="mt-8"
          title={
            <>
              Músicas do show{" "}
              <span className="font-normal text-fg-subtle">
                ({setlist.length} · repertório {show.repertoire.name})
              </span>
            </>
          }
          actions={
            setlist.length ? (
              <ShareRepertoireButton
                bandName={bandName}
                logoUrl={logoUrl}
                eventName={show.eventName}
                name={show.repertoire.name}
                description={`Show: ${title} · ${date} às ${show.time}`}
                songs={setlist}
              />
            ) : null
          }
        >
          <SetlistSongs
            noun="show"
            orderEndpoint={`/api/shows/${show.id}/songs`}
            songs={setlist}
            repertoireOrder={show.repertoire.songs.map((s) => s.id)}
            customOrder={show.songOrder.length > 0}
            canEdit={canEdit}
          />
        </CollapsibleSection>
      ) : null}

      {canSeeFinance ? (
        <Card
          title="Financeiro do show"
          collapseId="show:financeiro"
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

      {canSeeFinance && cacheCents > 0 && split.rows.length > 0 ? (
        <Card
          title="Divisão do cachê"
          collapseId="show:divisao"
          description="Quanto cada integrante recebe deste cachê, conforme a parte cadastrada em Dados da banda (despesas do show não entram na conta)."
          className="mt-8"
          actions={
            payableRows.length ? (
              <Badge tone={paidCount === payableRows.length ? "success" : "warning"}>
                {paidCount} de {payableRows.length} {payableRows.length === 1 ? "pago" : "pagos"}
              </Badge>
            ) : null
          }
        >
          <Table
            caption="Divisão do cachê"
            headers={[
              { label: "Integrante" },
              { label: "Parte" },
              { label: "Valor", align: "right" },
              { label: "Situação" },
              ...(canEditFinance ? [{ label: "Ações", align: "right" as const }] : []),
            ]}
          >
            {split.rows.map((r) => {
              const paid = paidByMember.get(r.id);
              const member = lineupById.get(r.id);
              return (
                <Tr key={r.id}>
                  <Td label="Integrante" strong>
                    {r.name}
                  </Td>
                  <Td label="Parte">
                    {r.label}
                    {r.adjusted ? (
                      <span className="block text-xs text-fg-muted">{r.baseLabel} + parte de quem não tocou</span>
                    ) : null}
                  </Td>
                  <Td label="Valor" numeric>
                    {r.excluded ? "—" : formatCents(r.amountCents)}
                    {paid && paid.cents !== r.amountCents ? (
                      <span className="block text-xs text-fg-muted">pago {formatCents(paid.cents)}</span>
                    ) : null}
                  </Td>
                  <Td label="Situação">
                    {paid ? (
                      <Badge tone="success">Pago</Badge>
                    ) : r.excluded ? (
                      <Badge>Não fez o show</Badge>
                    ) : r.amountCents === 0 ? (
                      <span className="text-fg-muted">—</span>
                    ) : (
                      <Badge tone="warning">Aguardando pagamento</Badge>
                    )}
                  </Td>
                  {canEditFinance ? (
                    <Td label="Ações" align="right">
                      {paid ? (
                        <span className="text-xs text-fg-muted">Pago em {formatDateOnly(paid.paidAt)}</span>
                      ) : r.excluded ? (
                        <SplitToggleButton showId={show.id} lineupMemberId={r.id} name={r.name} included={false} />
                      ) : (
                        <div className="flex flex-wrap items-start justify-end gap-2">
                          <SplitToggleButton showId={show.id} lineupMemberId={r.id} name={r.name} included />
                          {r.amountCents > 0 ? (
                            <LineupPayoutButton
                              showId={show.id}
                              lineupMemberId={r.id}
                              name={r.name}
                              amountCents={r.amountCents}
                              pix={
                                member?.pixKeyType && member.pixKey
                                  ? {
                                      typeLabel: PIX_KEY_TYPE_LABELS[member.pixKeyType].split(" (")[0],
                                      display: formatPixKey(member.pixKeyType, member.pixKey),
                                      copyText: pixKeyForCopy(member.pixKeyType, member.pixKey),
                                    }
                                  : null
                              }
                            />
                          ) : null}
                        </div>
                      )}
                    </Td>
                  ) : null}
                </Tr>
              );
            })}
          </Table>
          <dl className="mt-4 flex flex-wrap items-baseline justify-end gap-x-6 gap-y-1 border-t border-line pt-4 text-sm">
            <div className="flex gap-2">
              <dt className="text-fg-muted">Integrantes</dt>
              <dd className="tabular text-fg">{formatCents(split.totalCents)}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-medium text-fg">Fica para a banda</dt>
              <dd className={`tabular font-semibold ${split.remainderCents < 0 ? "text-danger-fg" : "text-fg"}`}>
                {formatCents(split.remainderCents)}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-fg-muted">
            Ao pagar um integrante, registre o pagamento: vira uma despesa paga (Financeiro do show, acima) e sai do
            caixa da banda. Quem não fez o show fica fora da divisão: a porcentagem dele é redistribuída entre quem
            tocou (proporcional à parte de cada um); valor fixo fica para a banda.
          </p>
          {split.remainderCents < 0 ? (
            <Alert tone="warning" className="mt-4">
              As partes dos integrantes passam do cachê deste show em {formatCents(-split.remainderCents)}.
            </Alert>
          ) : null}
        </Card>
      ) : canSeeFinance && canEditConfig && cacheCents > 0 && lineup.length === 0 ? (
        <p className="mt-4 text-sm text-fg-muted">
          Quer ver quanto cada integrante recebe deste cachê?{" "}
          <Link href="/banda#integrantes" className={linkClass}>
            Cadastre a formação da banda
          </Link>
          .
        </p>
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
