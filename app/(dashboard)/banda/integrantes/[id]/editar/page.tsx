import { LineupMemberForm } from "@/components/LineupMemberForm";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { lineupShareAccess, lineupUserOptions } from "@/lib/lineup-query";
import { prisma } from "@/lib/prisma";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Alterar integrante" };

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarIntegrantePage({ params }: PageProps) {
  const { bandId, access } = await requireBandModule("configuracoes", "edit", "/banda");
  const { id } = await params;
  const [member, users] = await Promise.all([
    prisma.lineupMember.findFirst({
      where: { id, bandId },
      select: {
        id: true,
        name: true,
        instrument: true,
        memberId: true,
        cacheShareType: true,
        cachePercentBps: true,
        cacheFixedCents: true,
        pixKeyType: true,
        pixKey: true,
      },
    }),
    lineupUserOptions(bandId, id),
  ]);
  if (!member) notFound();

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title={`Alterar ${member.name}`}
        back={{ href: "/banda#integrantes", label: "Voltar aos dados da banda" }}
      />
      <LineupMemberForm mode="edit" member={member} users={users} shareAccess={lineupShareAccess(access)} />
      <DangerZone
        title="Remover da formação"
        description="O integrante sai da formação e da divisão do cachê. Se tiver usuário no app, o acesso continua (Minha banda → Usuários)."
      >
        <ConfirmDeleteButton
          successMessage="Integrante removido."
          endpoint={`/api/band/lineup/${member.id}`}
          redirectTo="/banda#integrantes"
          itemLabel={`${member.name} da formação`}
        />
      </DangerZone>
    </div>
  );
}
