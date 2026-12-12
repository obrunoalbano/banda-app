import { LineupMemberForm } from "@/components/LineupMemberForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { lineupShareAccess, lineupUserOptions } from "@/lib/lineup-query";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Novo integrante" };

export default async function NovoIntegrantePage() {
  const { bandId, access } = await requireBandModule("configuracoes", "edit", "/banda");
  const users = await lineupUserOptions(bandId);
  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title="Novo integrante"
        description="Quem faz parte da formação da banda. Não precisa ter acesso ao app."
        back={{ href: "/banda#integrantes", label: "Voltar aos dados da banda" }}
      />
      <LineupMemberForm mode="create" users={users} shareAccess={lineupShareAccess(access)} />
    </div>
  );
}
