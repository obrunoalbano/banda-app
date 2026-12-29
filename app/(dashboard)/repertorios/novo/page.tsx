import { RepertoireForm } from "@/components/repertoire/RepertoireForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { isRepertoireLimitReached } from "@/lib/plan-query";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Novo repertório" };

export default async function NovoRepertorioPage() {
  const { bandId, plan } = await requireBandModule("administrativo", "edit", "/repertorios");
  // A listagem explica o limite do Grátis.
  if (await isRepertoireLimitReached(bandId, plan)) redirect("/repertorios");
  return (
    <div className={containerClass}>
      <PageHeader title="Novo repertório" back={{ href: "/repertorios", label: "Voltar à listagem" }} />
      <RepertoireForm mode="create" />
    </div>
  );
}
