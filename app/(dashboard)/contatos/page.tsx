import { DealStepBadge } from "@/components/deals/DealStepBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination, pageArgs, parsePage } from "@/components/ui/Pagination";
import { LeadIcon } from "@/components/ui/icons";
import { containerClass, linkClass } from "@/components/ui/styles";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { formatDateTimeShort } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Contatos" };

type PageProps = { searchParams: Promise<{ pagina?: string }> };

export default async function ContatosPage({ searchParams }: PageProps) {
  const { bandId, access, plan } = await requireBandModule("marketing");
  const canEdit = canAccess(access, "marketing", "edit");
  const page = parsePage((await searchParams).pagina);

  const [total, leads] = await Promise.all([
    prisma.lead.count({ where: { bandId } }),
    prisma.lead.findMany({
      where: { bandId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        whatsapp: true,
        source: true,
        createdAt: true,
        deals: { where: { bandId }, select: { step: true } },
      },
      ...pageArgs(page),
    }),
  ]);

  return (
    <div className={containerClass}>
      <PageHeader
        title="Contatos"
        description={
          <>
            Pedidos que chegam pelo formulário do seu site e pela busca de contratantes.{" "}
            <Link href="/integracoes/contato" className={linkClass}>
              Configurar o formulário
            </Link>
          </>
        }
      />

      {total === 0 ? (
        <EmptyState
          icon={LeadIcon}
          title="Nenhum contato recebido ainda"
          description="Conecte o formulário do seu site ou apareça na busca de contratantes, em Dados da banda."
          action={
            canEdit
              ? {
                  href: "/integracoes/contato",
                  label: "Configurar integração",
                  primary: true,
                }
              : undefined
          }
        />
      ) : (
        <>
          <Table
            caption="Contatos recebidos"
            headers={[
              { label: "Nome" },
              { label: "Email" },
              { label: "WhatsApp" },
              { label: "Origem" },
              ...(plan.isPro ? [{ label: "Fluxo" }] : []),
              { label: "Recebido em" },
              { label: "Ações", align: "right" },
            ]}
          >
            {leads.map((lead) => (
              <Tr key={lead.id}>
                <Td label="Nome" strong>
                  <RowLink href={`/contatos/${lead.id}`}>
                    {lead.name}
                  </RowLink>
                </Td>
                <Td label="Email">{lead.email}</Td>
                <Td label="WhatsApp">{lead.whatsapp}</Td>
                <Td label="Origem">{lead.source}</Td>
                {plan.isPro ? (
                  <Td label="Fluxo">{lead.deals[0] ? <DealStepBadge step={lead.deals[0].step} /> : null}</Td>
                ) : null}
                <Td label="Recebido em" numeric>
                  {formatDateTimeShort(lead.createdAt)}
                </Td>
                <Td label="Ações" align="right" cardHidden>
                  <Link href={`/contatos/${lead.id}`} className={linkClass} tabIndex={-1}>
                    Detalhes
                  </Link>
                </Td>
              </Tr>
            ))}
          </Table>
          <Pagination page={page} total={total} basePath="/contatos" />
        </>
      )}
    </div>
  );
}
