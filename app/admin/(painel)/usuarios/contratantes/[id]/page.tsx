import { AccountActions } from "@/components/admin/AccountActions";
import { ContractorStatus } from "@/components/admin/ContractorStatus";
import { Card } from "@/components/ui/Card";
import { DetailItem, DetailList } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { formatDateTimeShort } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireAdminId } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Contratante" };

export default async function AdminContratantePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminId();
  const { id } = await params;
  // Só a conta: o conteúdo dos pedidos e o que foi combinado são do contratante.
  const contractor = await prisma.contractor.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      city: true,
      state: true,
      createdAt: true,
      lastLoginAt: true,
      disabledAt: true,
      emailVerifiedAt: true,
      _count: { select: { requests: true, venues: true } },
    },
  });
  if (!contractor) notFound();

  return (
    <div className={containerClass}>
      <PageHeader
        title={contractor.name}
        description={`Conta criada em ${formatDateTimeShort(contractor.createdAt)}`}
        back={{ href: "/admin/usuarios/contratantes", label: "Voltar aos contratantes" }}
      >
        <ContractorStatus disabled={!!contractor.disabledAt} verified={!!contractor.emailVerifiedAt} />
      </PageHeader>
      <div className="flex flex-col gap-8">
        <Card title="Conta">
          <AccountActions
            kind="contractor"
            id={contractor.id}
            name={contractor.name}
            disabled={!!contractor.disabledAt}
          />
        </Card>
        <DetailList>
          <DetailItem label="Email de acesso">{contractor.email}</DetailItem>
          <DetailItem label="Telefone">{contractor.phone}</DetailItem>
          <DetailItem label="Cidade">
            {contractor.city}/{contractor.state}
          </DetailItem>
          <DetailItem label="Último acesso" numeric>
            {contractor.lastLoginAt ? formatDateTimeShort(contractor.lastLoginAt) : "Nunca entrou"}
          </DetailItem>
          <DetailItem label="Pedidos de contato" numeric>
            {contractor._count.requests}
          </DetailItem>
          <DetailItem label="Casas cadastradas" numeric>
            {contractor._count.venues}
          </DetailItem>
        </DetailList>
      </div>
    </div>
  );
}
