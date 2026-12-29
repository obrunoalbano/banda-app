import { OutreachForm } from "@/components/outreach/OutreachForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass } from "@/components/ui/styles";
import { aiUsedThisWeek } from "@/lib/ai-quota";
import { isOutreachAiEnabled } from "@/lib/outreach-ai";
import { getOutreachBandValues } from "@/lib/outreach-query";
import { FREE_LIMITS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Nova abordagem" };

export default async function NovaAbordagemPage() {
  const { bandId, plan } = await requireBandModule("marketing", "edit", "/abordagem");
  // A listagem explica o limite do Grátis.
  if (!plan.isPro && (await prisma.outreachMessage.count({ where: { bandId } })) >= FREE_LIMITS.outreachMessages) {
    redirect("/abordagem");
  }
  const [band, aiUsed] = await Promise.all([getOutreachBandValues(bandId), plan.isPro ? null : aiUsedThisWeek(bandId)]);
  return (
    <div className={containerNarrowClass}>
      <PageHeader title="Nova abordagem" back={{ href: "/abordagem", label: "Voltar à listagem" }} />
      <OutreachForm band={band} aiEnabled={isOutreachAiEnabled()} aiUsedThisWeek={aiUsed} />
    </div>
  );
}
