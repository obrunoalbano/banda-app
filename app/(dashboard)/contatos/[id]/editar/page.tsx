import { LeadForm } from "@/components/LeadForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { prisma } from "@/lib/prisma";
import { requireBandModule } from "@/lib/session";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Alterar contato" };

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarContatoPage({ params }: PageProps) {
  const { bandId } = await requireBandModule("marketing", "edit", "/contatos");
  const { id } = await params;
  const lead = await prisma.lead.findFirst({
    // Pedido de contratante não é alterado pela banda.
    where: { id, bandId, fromContractor: false },
    select: {
      id: true,
      name: true,
      email: true,
      whatsapp: true,
      source: true,
      eventDate: true,
      city: true,
      eventType: true,
      eventDescription: true,
    },
  });
  if (!lead) notFound();

  return (
    <div className={containerClass}>
      <PageHeader title="Alterar contato" back={{ href: `/contatos/${lead.id}`, label: "Voltar aos detalhes" }} />
      <LeadForm lead={lead} />
    </div>
  );
}
