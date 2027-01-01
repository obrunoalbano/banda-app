import { AddToFlowButton } from "@/components/deals/AddToFlowButton";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { DetailItem, DetailList, ExternalLink } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EditIcon, EmailIcon, WhatsappIcon } from "@/components/ui/icons";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { containerClass } from "@/components/ui/styles";
import { CONTRACTOR_LEAD_SOURCE } from "@/lib/contractor-requests";
import { formatDateTimeFull, formatSentAt, instagramHref, whatsappHref } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Contato" };
import { notFound } from "next/navigation";

type PageProps = { params: Promise<{ id: string }> };

export default async function ContatoDetalhePage({ params }: PageProps) {
  const { bandId, access, plan } = await requireBandModule("marketing");
  const canEdit = canAccess(access, "marketing", "edit");
  const { id } = await params;
  const lead = await prisma.lead.findFirst({ where: { id, bandId } });
  if (!lead) notFound();
  const deal = await prisma.deal.findFirst({
    where: { bandId, leadId: lead.id },
    select: { id: true, step: true },
  });

  const wa = whatsappHref(lead.whatsapp);
  const contact = {
    email: (
      <ExternalLink href={`mailto:${lead.email}`} icon={EmailIcon}>
        {lead.email}
      </ExternalLink>
    ),
    whatsapp: wa ? (
      <ExternalLink href={wa} icon={WhatsappIcon}>
        {lead.whatsapp}
      </ExternalLink>
    ) : (
      lead.whatsapp
    ),
  };
  const addToFlow =
    canEdit && plan.isPro ? <AddToFlowButton origin={{ leadId: lead.id }} deal={deal} /> : null;

  // Pedido da busca de contratantes: os dados são de quem pediu, então a única ação é "Adicionar ao fluxo".
  if (lead.fromContractor) {
    const venueInstagram = instagramHref(lead.venueInstagram);
    return (
      <div className={containerClass}>
        <PageHeader
          eyebrow={<Badge tone="info">{CONTRACTOR_LEAD_SOURCE}</Badge>}
          title={lead.name}
          description={`Recebido ${formatSentAt(lead.createdAt)}`}
          back={{ href: "/contatos", label: "Voltar aos contatos" }}
          actions={addToFlow}
        />
        <DetailList className="max-w-3xl">
          <DetailItem label="WhatsApp">{contact.whatsapp}</DetailItem>
          <DetailItem label="Email">{contact.email}</DetailItem>
          <DetailItem label="Origem">{CONTRACTOR_LEAD_SOURCE}</DetailItem>
          <DetailItem label="Data do evento">{lead.eventDate}</DetailItem>
          <DetailItem label="Cidade do evento">
            {lead.city}/{lead.state}
          </DetailItem>
          <DetailItem label="Tipo de evento">{lead.eventType}</DetailItem>
          {lead.venueName ? <DetailItem label="Casa de show">{lead.venueName}</DetailItem> : null}
          {lead.venueAddress ? <DetailItem label="Endereço da casa">{lead.venueAddress}</DetailItem> : null}
          {lead.venueCapacity ? (
            <DetailItem label="Capacidade da casa">{lead.venueCapacity.toLocaleString("pt-BR")} pessoas</DetailItem>
          ) : null}
          {lead.venueInstagram ? (
            <DetailItem label="Instagram da casa">
              {venueInstagram ? (
                <ExternalLink href={venueInstagram}>{lead.venueInstagram}</ExternalLink>
              ) : (
                lead.venueInstagram
              )}
            </DetailItem>
          ) : null}
          <DetailItem label="Mensagem" wide preserveLines>
            {lead.eventDescription}
          </DetailItem>
        </DetailList>
      </div>
    );
  }

  const metadataStr = lead.metadata == null ? null : JSON.stringify(lead.metadata, null, 2);

  return (
    <div className={containerClass}>
      <PageHeader
        title={lead.name}
        description={`Recebido em ${formatDateTimeFull(lead.createdAt)}`}
        back={{ href: "/contatos", label: "Voltar aos contatos" }}
        actions={
          canEdit ? (
            <ButtonLink href={`/contatos/${lead.id}/editar`} icon={EditIcon}>
              Alterar
            </ButtonLink>
          ) : null
        }
      />

      {addToFlow ? <div className="mb-6">{addToFlow}</div> : null}

      <DetailList className="max-w-3xl">
        <DetailItem label="Email" wide>
          {contact.email}
        </DetailItem>
        <DetailItem label="WhatsApp">{contact.whatsapp}</DetailItem>
        <DetailItem label="Origem">{lead.source}</DetailItem>
        <DetailItem label="Data do evento">{lead.eventDate}</DetailItem>
        <DetailItem label="Cidade">{lead.city}</DetailItem>
        <DetailItem label="Tipo de evento">{lead.eventType}</DetailItem>
        <DetailItem label="Descrição do evento" wide preserveLines>
          {lead.eventDescription}
        </DetailItem>
        {metadataStr ? (
          <DetailItem label="Metadados" wide>
            <CodeBlock>{metadataStr}</CodeBlock>
          </DetailItem>
        ) : null}
      </DetailList>
      {canEdit ? (
        <DangerZone title="Remover contato">
          <ConfirmDeleteButton
            successMessage="Contato removido."
            endpoint={`/api/leads/${lead.id}`}
            redirectTo="/contatos"
            itemLabel={`o contato "${lead.name}"`}
          />
        </DangerZone>
      ) : null}
    </div>
  );
}
