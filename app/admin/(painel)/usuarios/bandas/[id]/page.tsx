import { AccountStatus } from "@/components/admin/AccountStatus";
import { AccountActions } from "@/components/admin/AccountActions";
import { BandPlanForm } from "@/components/admin/BandPlanForm";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DetailItem, DetailList, ExternalLink } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { BAND_ROLE_TONES, accessLabel } from "@/lib/band-roles";
import { formatDateOnly, formatDateTimeShort } from "@/lib/format";
import { memberStatus } from "@/lib/members";
import { isManageable, SUBSCRIPTION_STATUS_LABELS } from "@/lib/billing";
import { PLAN_SELECT } from "@/lib/plan-query";
import { stripeCustomerUrl } from "@/lib/stripe";
import { cycleEnd, PLAN_CYCLE_LABELS, planLabel, resolvePlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { requireAdminId } from "@/lib/session";
import { todayDateOnly, toDateOnlyString } from "@/lib/shows";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Banda" };

type PageProps = { params: Promise<{ id: string }> };

/** Visão da banda para a equipe: dados cadastrais, integrantes, uso e ativação (sem dados de negócio). */
export default async function AdminBandaDetalhePage({ params }: PageProps) {
  await requireAdminId();
  const { id } = await params;
  const band = await prisma.band.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      responsible: true,
      phone: true,
      slug: true,
      ...PLAN_SELECT,
      proRequestedAt: true,
      proRequestedCycle: true,
      // Depois do PLAN_SELECT: precisa de tudo que ele traz, mais o cliente e o ciclo.
      subscription: { select: { status: true, accessUntil: true, nextChargeOn: true, customerId: true, cycle: true } },
      disabledAt: true,
      publicAgendaEnabled: true,
      leadFormEnabled: true,
      _count: { select: { venues: true, shows: true, leads: true } },
      members: {
        orderBy: [{ role: "asc" }, { name: "asc" }],
        select: { id: true, name: true, email: true, role: true, profile: { select: { name: true } }, userId: true, inviteExpiresAt: true },
      },
    },
  });
  if (!band) notFound();
  const today = todayDateOnly();
  const plan = resolvePlan(band, today);
  // Assinatura nova soma aos dias que a banda já tem.
  const from = plan.isPro ? (plan.nextChargeOn ?? plan.lastDay) : today;
  const sub = band.subscription;
  const paying = isManageable(sub?.status);
  const month = toDateOnlyString(cycleEnd(from, "MENSAL"));
  const year = toDateOnlyString(cycleEnd(from, "ANUAL"));

  return (
    <div className={containerClass}>
      <PageHeader
        title={band.name}
        description={`Banda criada em ${formatDateTimeShort(band.createdAt)}`}
        back={{ href: "/admin/usuarios/bandas", label: "Voltar às bandas" }}
      >
        <AccountStatus disabled={!!band.disabledAt} provisional={false} />
      </PageHeader>

      <div className="flex flex-col gap-8">
        <Card title="Banda">
          <AccountActions kind="band" id={band.id} name={band.name} disabled={!!band.disabledAt} />
        </Card>

        <Card
          title="Plano"
          description={
            plan.nextChargeOn
              ? `Pro pelo Stripe, com renovação em ${formatDateOnly(plan.nextChargeOn)}.`
              : plan.isPro
              ? `${planLabel(plan)} até ${formatDateOnly(plan.lastDay)}.`
              : `Grátis. ${plan.source === "teste" ? "O teste" : "O Pro"} terminou em ${formatDateOnly(plan.lastDay)}.`
          }
        >
          {band.proRequestedAt ? (
            <p className="mb-4 text-sm text-fg">
              Pediu o Pro {PLAN_CYCLE_LABELS[band.proRequestedCycle ?? "MENSAL"].toLowerCase()} em{" "}
              {formatDateTimeShort(band.proRequestedAt)}. Fale com a banda, combine o pagamento e libere aqui.
            </p>
          ) : null}
          {sub?.status ? (
            <p className="mb-4 text-sm text-fg">
              Assinatura {PLAN_CYCLE_LABELS[sub.cycle ?? "MENSAL"].toLowerCase()} no Stripe:{" "}
              {SUBSCRIPTION_STATUS_LABELS[sub.status] ?? sub.status}.{" "}
              {paying && band.disabledAt ? (
                <strong className="font-medium">A banda está desativada e continua sendo cobrada: cancele no Stripe. </strong>
              ) : null}
              <ExternalLink href={stripeCustomerUrl(sub.customerId)}>Abrir no Stripe</ExternalLink>
            </p>
          ) : null}
          {paying ? (
            <p className="mb-4 text-sm text-fg-muted">
              A cobrança é automática. Use &ldquo;Pro até&rdquo; só para dar dias extras; cancelar e devolver é no Stripe.
            </p>
          ) : null}
          <BandPlanForm
            key={`${toDateOnlyString(plan.lastDay)}-${plan.source}`}
            bandId={band.id}
            bandName={band.name}
            suggested={{ month, year, initial: band.proRequestedCycle === "ANUAL" ? year : month }}
            hasSubscription={band.proUntil !== null && band.proUntil >= today}
            hasRequest={band.proRequestedAt !== null}
          />
        </Card>

        <DetailList>
          <DetailItem label="Responsável">{band.responsible}</DetailItem>
          <DetailItem label="Telefone">{band.phone}</DetailItem>
          <DetailItem label="Endereço público" wide>
            {band.publicAgendaEnabled ? (
              <ExternalLink href={`/b/${band.slug}`}>/b/{band.slug}</ExternalLink>
            ) : (
              `/b/${band.slug}`
            )}
          </DetailItem>
          <DetailItem label="Integrações">
            <span className="flex flex-wrap gap-2">
              {band.publicAgendaEnabled ? <Badge tone="success">Agenda pública</Badge> : <Badge>Agenda desligada</Badge>}
              {band.leadFormEnabled ? <Badge tone="success">Formulário</Badge> : <Badge>Formulário desligado</Badge>}
            </span>
          </DetailItem>
          <DetailItem label="Uso" numeric>
            {band._count.venues} casas · {band._count.shows} shows · {band._count.leads} contatos
          </DetailItem>
        </DetailList>

        <Table
          caption="Usuários"
          headers={[{ label: "Nome" }, { label: "Email" }, { label: "Acesso" }, { label: "Situação" }]}
        >
          {band.members.map((m) => {
            const status = memberStatus(m);
            return (
              <Tr key={m.id}>
                <Td label="Nome" strong>
                  {m.userId ? (
                    <RowLink href={`/admin/usuarios/contas/${m.userId}`}>
                      {m.name}
                    </RowLink>
                  ) : (
                    m.name
                  )}
                </Td>
                <Td label="Email">{m.email}</Td>
                <Td label="Acesso">
                  <Badge tone={BAND_ROLE_TONES[m.role]}>{accessLabel(m.role, m.profile?.name)}</Badge>
                </Td>
                <Td label="Situação">
                  {status === "active" ? (
                    <Badge tone="success">Com acesso</Badge>
                  ) : (
                    <Badge tone="warning">{status === "pending" ? "Convite enviado" : "Convite expirado"}</Badge>
                  )}
                </Td>
              </Tr>
            );
          })}
        </Table>
      </div>
    </div>
  );
}
