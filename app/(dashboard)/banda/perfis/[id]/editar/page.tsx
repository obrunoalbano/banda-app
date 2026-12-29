import { PlanNotice } from "@/components/plan/PlanNotice";
import { ProfileForm } from "@/components/ProfileForm";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { PROFILE_LEVEL_SELECT } from "@/lib/band-profiles";
import { profileDeleteBlock, profileSummary } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireBandAdmin } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Alterar perfil" };

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarPerfilPage({ params }: PageProps) {
  const { bandId, plan } = await requireBandAdmin("/banda");
  const { id } = await params;
  const profile = await prisma.bandProfile.findFirst({
    where: { id, bandId },
    select: {
      id: true,
      name: true,
      ...PROFILE_LEVEL_SELECT,
      _count: { select: { members: true, inviteLinkOf: true } },
    },
  });
  if (!profile) notFound();
  const { _count, ...data } = profile;
  const members = _count.members;

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title={`Alterar perfil ${profile.name}`}
        back={{ href: "/banda/perfis", label: "Voltar aos perfis" }}
        description={
          members
            ? `${members} ${members === 1 ? "usuário usa" : "usuários usam"} este perfil. As mudanças valem na hora para ${members === 1 ? "ele" : "todos"}.`
            : "Nenhum usuário usa este perfil ainda."
        }
      />
      {plan.isPro ? (
        <ProfileForm mode="edit" profile={data} />
      ) : (
        <PlanNotice>
          {profileSummary(data)}. No plano Grátis, o perfil continua valendo, mas não pode ser alterado.
        </PlanNotice>
      )}
      <DangerZone
        title="Remover perfil"
        description="Usuários com este perfil precisam trocar de acesso antes. Esta ação não pode ser desfeita."
      >
        <ConfirmDeleteButton
          successMessage="Perfil removido."
          endpoint={`/api/band/profiles/${profile.id}`}
          redirectTo="/banda/perfis"
          itemLabel={`o perfil "${profile.name}"`}
          disabledReason={profileDeleteBlock(members, _count.inviteLinkOf) ?? undefined}
        />
      </DangerZone>
    </div>
  );
}
