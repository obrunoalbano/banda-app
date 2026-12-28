import { OutreachForm } from "@/components/outreach/OutreachForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass } from "@/components/ui/styles";
import { isOutreachAiEnabled } from "@/lib/outreach-ai";
import { getOutreachBandValues } from "@/lib/outreach-query";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nova abordagem" };

export default async function NovaAbordagemPage() {
  const { bandId } = await requireBandModule("marketing", "edit", "/abordagem");
  const band = await getOutreachBandValues(bandId);
  return (
    <div className={containerNarrowClass}>
      <PageHeader title="Nova abordagem" back={{ href: "/abordagem", label: "Voltar à listagem" }} />
      <OutreachForm band={band} aiEnabled={isOutreachAiEnabled()} />
    </div>
  );
}
