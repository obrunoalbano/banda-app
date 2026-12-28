import { OutreachForm } from "@/components/outreach/OutreachForm";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass } from "@/components/ui/styles";
import { isOutreachAiEnabled } from "@/lib/outreach-ai";
import { getOutreachBandValues } from "@/lib/outreach-query";
import { prisma } from "@/lib/prisma";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Alterar abordagem" };

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarAbordagemPage({ params }: PageProps) {
  const { bandId } = await requireBandModule("marketing", "edit", "/abordagem");
  const { id } = await params;
  const [message, band] = await Promise.all([
    prisma.outreachMessage.findFirst({ where: { id, bandId }, select: { id: true, name: true, body: true } }),
    getOutreachBandValues(bandId),
  ]);
  if (!message) notFound();
  return (
    <div className={containerNarrowClass}>
      <PageHeader title="Alterar abordagem" back={{ href: "/abordagem", label: "Voltar à listagem" }} />
      <OutreachForm message={message} band={band} aiEnabled={isOutreachAiEnabled()} />
      <DangerZone title="Remover abordagem" description="A mensagem sai da lista e do Fluxo de contatos.">
        <ConfirmDeleteButton
          endpoint={`/api/outreach/${message.id}`}
          redirectTo="/abordagem"
          itemLabel={`a abordagem "${message.name}"`}
          successMessage="Abordagem removida."
        />
      </DangerZone>
    </div>
  );
}
