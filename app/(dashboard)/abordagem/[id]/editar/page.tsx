import { PlanNotice } from "@/components/plan/PlanNotice";
import { OutreachForm } from "@/components/outreach/OutreachForm";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass } from "@/components/ui/styles";
import { aiUsedThisWeek } from "@/lib/ai-quota";
import { enabledOutreachIds } from "@/lib/plan-query";
import { isOutreachAiEnabled } from "@/lib/outreach-ai";
import { getOutreachBandValues } from "@/lib/outreach-query";
import { prisma } from "@/lib/prisma";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Alterar abordagem" };

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarAbordagemPage({ params }: PageProps) {
  const { bandId, plan } = await requireBandModule("marketing", "edit", "/abordagem");
  const { id } = await params;
  const [message, band, enabled, aiUsed] = await Promise.all([
    prisma.outreachMessage.findFirst({ where: { id, bandId }, select: { id: true, name: true, body: true } }),
    getOutreachBandValues(bandId),
    enabledOutreachIds(bandId, plan),
    plan.isPro ? null : aiUsedThisWeek(bandId),
  ]);
  if (!message) notFound();
  return (
    <div className={containerNarrowClass}>
      <PageHeader title="Alterar abordagem" back={{ href: "/abordagem", label: "Voltar à listagem" }} />
      {enabled && !enabled.has(message.id) ? (
        <>
          <PlanNotice className="mb-4">
            Esta abordagem fica guardada no plano Grátis. Para usar, remova outra ou assine o Pro.
          </PlanNotice>
          <p className="whitespace-pre-wrap break-words rounded-lg border border-line bg-surface-muted p-4 text-sm text-fg-muted">
            {message.body}
          </p>
        </>
      ) : (
        <OutreachForm message={message} band={band} aiEnabled={isOutreachAiEnabled()} aiUsedThisWeek={aiUsed} />
      )}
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
