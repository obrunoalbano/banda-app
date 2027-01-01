import type { AttendanceStatus } from "@/app/generated/prisma/enums";
import { AttendanceButtons } from "@/components/rehearsals/AttendanceButtons";
import { PlanEndingNotice } from "@/components/plan/PlanEndingNotice";
import { ShowPaymentBadge } from "@/components/ShowPaymentBadge";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AddIcon, StarIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { Stat } from "@/components/ui/Stat";
import { containerClass, cx, linkClass } from "@/components/ui/styles";
import { addDays, isShowOverdue } from "@/lib/finance";
import { entryMoneySelect } from "@/lib/finance-query";
import { formatDateOnlyWeekday, formatDayMonthWeekday, formatRelative } from "@/lib/format";
import { receivableTotals } from "@/lib/home";
import { formatCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { getMemberId, myNextResponses, upcomingRehearsalWhere } from "@/lib/rehearsal-query";
import { formatOccurrence } from "@/lib/rehearsal-view";
import { nextOccurrence } from "@/lib/rehearsals";
import { canAccess, hasAnyModule } from "@/lib/permissions";
import { getBandRating } from "@/lib/review-query";
import { averageLabel, MAX_STARS, ratingCountLabel } from "@/lib/reviews";
import { requireBandContext } from "@/lib/session";
import { todayDateOnly, toDateOnlyString } from "@/lib/shows";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Início" };

const SHOW_LIMIT = 5;
const LEAD_LIMIT = 5;
const NEW_LEAD_DAYS = 7;

/** Linha de lista do Início: a linha inteira é o link (alvo de toque confortável). */
function HomeRow({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="-mx-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md px-2 py-2 hover:bg-surface-muted"
      >
        {children}
      </Link>
    </li>
  );
}

export default async function InicioPage() {
  const ctx = await requireBandContext();
  const { bandId, bandName, userId, access } = ctx;
  // O Pro acabou: quem administra escolhe como a banda continua (uma vez).
  if (ctx.isAdmin && ctx.plan.choicePending) redirect("/fim-do-pro");
  const today = todayDateOnly();
  const now = new Date();
  // Cada bloco segue o perfil de acesso: sem o módulo, nem consulta (e o bloco não aparece).
  const adm = canAccess(access, "administrativo");
  const fin = canAccess(access, "financeiro");
  const mkt = canAccess(access, "marketing");
  const canEdit = canAccess(access, "administrativo", "edit");
  const canEditConfig = canAccess(access, "configuracoes", "edit");
  const none = Promise.resolve([] as never[]);
  const zero = Promise.resolve(0);

  const [upcomingShows, upcomingShowCount, unpaidShows, pendingEntries, rehearsalRows, memberId, leads, newLeadCount, rating] =
    await Promise.all([
      !adm
        ? none
        : prisma.show.findMany({
            where: { bandId, date: { gte: today } },
            orderBy: [{ date: "asc" }, { time: "asc" }],
            take: SHOW_LIMIT,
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
          }),
      !adm ? zero : prisma.show.count({ where: { bandId, date: { gte: today }, cancelledAt: null } }),
      !fin
        ? none
        : prisma.show.findMany({
            where: { bandId, paymentStatus: "AGUARDANDO_PAGAMENTO", cancelledAt: null, cacheCents: { gt: 0 } },
            select: { cacheCents: true, paymentStatus: true, date: true, paymentDueDate: true, cancelledAt: true },
          }),
      !fin
        ? none
        : prisma.financeEntry.findMany({
            where: { bandId, type: "RECEITA", paidAt: null },
            select: entryMoneySelect,
          }),
      !adm
        ? none
        : prisma.rehearsal.findMany({
            where: upcomingRehearsalWhere(bandId, today),
            select: {
              id: true,
              name: true,
              location: true,
              date: true,
              time: true,
              recurrence: true,
              recurrenceUntil: true,
            },
            take: 100,
          }),
      getMemberId(bandId, userId),
      !mkt
        ? none
        : prisma.lead.findMany({
            where: { bandId },
            orderBy: { createdAt: "desc" },
            take: LEAD_LIMIT,
            select: { id: true, name: true, eventType: true, city: true, createdAt: true },
          }),
      !mkt ? zero : prisma.lead.count({ where: { bandId, createdAt: { gte: addDays(now, -NEW_LEAD_DAYS) } } }),
      adm || mkt ? getBandRating(bandId) : null,
    ]);

  const receivable = receivableTotals(unpaidShows, pendingEntries, today);

  const nextRehearsal =
    rehearsalRows
      .flatMap((r) => {
        const next = nextOccurrence(r, today);
        return next ? [{ ...r, next }] : [];
      })
      .sort((a, b) => a.next.getTime() - b.next.getTime() || a.time.localeCompare(b.time))[0] ?? null;
  const myAnswer: AttendanceStatus | null =
    nextRehearsal && memberId
      ? ((await myNextResponses(memberId, [nextRehearsal])).get(nextRehearsal.id) ?? null)
      : null;

  const firstShow = upcomingShows.find((s) => !s.cancelledAt);

  return (
    <div className={containerClass}>
      <PageHeader
        title="Início"
        description={`O que vem por aí na ${bandName}.`}
        actions={
          canEdit ? (
            <ButtonLink href="/shows/nova" icon={AddIcon}>
              Novo show
            </ButtonLink>
          ) : null
        }
      />

      <PlanEndingNotice ctx={ctx} />

      {!adm && !fin && !mkt ? (
        <EmptyState
          title="Nada para mostrar aqui"
          description={
            canAccess(ctx.memberAccess, "financeiro")
              ? "Seu acesso nesta banda inclui o Financeiro, que faz parte do plano Pro. Ele volta quando a banda assinar."
              : hasAnyModule(access)
              ? "Seu acesso nesta banda inclui só as Configurações. Use o menu para abri-las."
              : "Seu perfil ainda não tem acesso a nenhum módulo desta banda. Fale com um administrador."
          }
        />
      ) : null}

      <section aria-label="Resumo" className={cx(
          "mb-8 grid grid-cols-2 gap-3 empty:hidden",
          adm && fin && mkt ? "lg:grid-cols-5" : "lg:grid-cols-4",
        )}>
        {adm ? (
          <Stat
            label="Próximos shows"
            value={upcomingShowCount}
            hint={firstShow ? `Próximo: ${formatDayMonthWeekday(firstShow.date)}` : "Nenhum marcado"}
          />
        ) : null}
        {fin ? (
          <Stat
            label="A receber"
            value={formatCents(receivable.totalCents)}
            tone={receivable.overdueCents > 0 ? "danger" : undefined}
            hint={
              receivable.overdueCents > 0
                ? `${formatCents(receivable.overdueCents)} atrasado`
                : receivable.count > 0
                  ? "Nada atrasado"
                  : "Tudo recebido"
            }
          />
        ) : null}
        {adm ? (
          <Stat
            label="Próximo ensaio"
            value={nextRehearsal ? formatDayMonthWeekday(nextRehearsal.next) : "—"}
            hint={nextRehearsal ? `${nextRehearsal.name} · ${nextRehearsal.time}` : "Nenhum marcado"}
          />
        ) : null}
        {mkt ? <Stat label="Contatos novos" value={newLeadCount} hint={`Últimos ${NEW_LEAD_DAYS} dias`} /> : null}
        {adm || mkt ? (
          <Stat
            label="Avaliação geral"
            // Cinco blocos: no celular o último ocupa a linha toda.
            className={adm && fin && mkt ? "col-span-2 lg:col-span-1" : undefined}
            value={
              rating ? (
                <span className="inline-flex items-center gap-1.5">
                  {averageLabel(rating.average)}
                  <StarIcon className="size-5 fill-current" aria-hidden />
                </span>
              ) : (
                "—"
              )
            }
            hint={rating ? `De ${MAX_STARS}, em ${ratingCountLabel(rating.count)}` : "Nenhuma nota ainda"}
          />
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {adm ? (
          <Card
            title="Próximos shows"
            actions={
              <Link href="/shows" className={linkClass}>
                Ver todos
              </Link>
            }
          >
            {upcomingShows.length === 0 ? (
              <p className="text-sm text-fg-muted">
                Nenhum show marcado daqui para frente.{" "}
                {canEdit ? (
                  <Link href="/shows/nova" className={linkClass}>
                    Cadastrar show
                  </Link>
                ) : null}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {upcomingShows.map((show) => {
                  const city = show.venue?.city ?? show.privateCity;
                  const state = show.venue?.state ?? show.privateState;
                  return (
                    <HomeRow key={show.id} href={`/shows/${show.id}`}>
                      <span className="min-w-0">
                        <span className="tabular block text-sm font-medium text-fg">
                          {formatDateOnlyWeekday(show.date)} · {show.time}
                        </span>
                        <span className="block truncate text-sm text-fg-muted">
                          {show.venue?.name ?? "Evento Particular"}
                          {city ? ` · ${city}${state ? `/${state}` : ""}` : ""}
                        </span>
                      </span>
                      {show.cancelledAt ? (
                        <Badge tone="danger">Cancelado</Badge>
                      ) : (
                        <ShowPaymentBadge status={show.paymentStatus} overdue={isShowOverdue(show, today)} />
                      )}
                    </HomeRow>
                  );
                })}
              </ul>
            )}
          </Card>
        ) : null}

        {adm ? (
          <Card
            title="Próximo ensaio"
            actions={
              <Link href="/ensaios" className={linkClass}>
                Ver ensaios
              </Link>
            }
          >
            {nextRehearsal ? (
              <div className="flex flex-col gap-3">
                <div>
                  <Link href={`/ensaios/${nextRehearsal.id}`} className={`${linkClass} text-sm`}>
                    {nextRehearsal.name}
                  </Link>
                  <p className="mt-1 text-sm text-fg-muted">
                    {formatOccurrence(nextRehearsal.next, nextRehearsal.time)}
                    {nextRehearsal.location ? ` · ${nextRehearsal.location}` : ""}
                  </p>
                </div>
                {memberId ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-fg-muted">Você vai?</span>
                    <AttendanceButtons
                      rehearsalId={nextRehearsal.id}
                      occurrenceDate={toDateOnlyString(nextRehearsal.next)}
                      current={myAnswer}
                      size="sm"
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-fg-muted">
                Nenhum ensaio marcado.{" "}
                {canEdit ? (
                  <Link href="/ensaios/novo" className={linkClass}>
                    Marcar ensaio
                  </Link>
                ) : null}
              </p>
            )}
          </Card>
        ) : null}

        {fin ? (
          <Card
            title="A receber"
            actions={
              <Link href="/financeiro" className={linkClass}>
                Abrir Financeiro
              </Link>
            }
          >
            {receivable.count === 0 ? (
              <p className="text-sm text-fg-muted">Nenhum cachê ou receita pendente.</p>
            ) : (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-fg-muted">Pendente</dt>
                  <dd className="tabular mt-1 text-lg font-semibold text-fg">{formatCents(receivable.totalCents)}</dd>
                  <dd className="text-xs text-fg-subtle">
                    {receivable.count} {receivable.count === 1 ? "item" : "itens"}
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Atrasado</dt>
                  <dd
                    className={`tabular mt-1 text-lg font-semibold ${receivable.overdueCents > 0 ? "text-danger-fg" : "text-fg"}`}
                  >
                    {formatCents(receivable.overdueCents)}
                  </dd>
                </div>
              </dl>
            )}
          </Card>
        ) : null}

        {mkt ? (
          <Card
            title="Contatos recentes"
            actions={
              <Link href="/contatos" className={linkClass}>
                Ver todos
              </Link>
            }
          >
            {leads.length === 0 ? (
              <p className="text-sm text-fg-muted">
                Nenhum contato recebido ainda.{" "}
                {canEditConfig ? (
                  <Link href="/integracoes/contato" className={linkClass}>
                    Colocar o formulário no seu site
                  </Link>
                ) : null}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {leads.map((lead) => (
                  <HomeRow key={lead.id} href={`/contatos/${lead.id}`}>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-fg">{lead.name}</span>
                      {lead.eventType || lead.city ? (
                        <span className="block truncate text-sm text-fg-muted">
                          {[lead.eventType, lead.city].filter(Boolean).join(" · ")}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-xs text-fg-subtle">{formatRelative(lead.createdAt, now)}</span>
                  </HomeRow>
                ))}
              </ul>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
