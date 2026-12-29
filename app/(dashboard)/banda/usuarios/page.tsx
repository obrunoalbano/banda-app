import { AddMemberForm } from "@/components/AddMemberForm";
import { BandInviteLinkPanel } from "@/components/BandInviteLinkPanel";
import { MemberActions } from "@/components/MemberActions";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { Table, Td, Tr } from "@/components/ui/Table";
import { bandLinkUrl } from "@/lib/band-link";
import { listBandProfiles } from "@/lib/band-profiles";
import { BAND_ROLE_TONES, accessLabel } from "@/lib/band-roles";
import { lastAdminBlock, memberStatus } from "@/lib/members";
import { prisma } from "@/lib/prisma";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Usuários" };

const STATUS = {
  active: { label: "Com acesso", tone: "success" },
  pending: { label: "Convite enviado", tone: "warning" },
  expired: { label: "Convite expirado", tone: "danger" },
} as const;

export default async function UsuariosPage() {
  // Lista: quem vê Configurações. Gerenciar (convidar, mudar acesso, remover, link): só administradores.
  const { bandId, userId, isAdmin: canEdit, plan } = await requireBandModule("configuracoes");
  const members = await prisma.bandMember.findMany({
    where: { bandId },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      profileId: true,
      profile: { select: { name: true } },
      userId: true,
      inviteExpiresAt: true,
      user: { select: { name: true, email: true } },
    },
  });
  const now = new Date();
  const [link, profiles] = canEdit
    ? await Promise.all([
        prisma.band.findUnique({
          where: { id: bandId },
          select: { inviteLinkNonce: true, inviteLinkRole: true, inviteLinkProfileId: true },
        }),
        listBandProfiles(bandId),
      ])
    : [null, []];
  // No Grátis ninguém recebe um perfil novo: cada seletor oferece só o perfil que já está em uso ali.
  const profilesFor = (currentId: string | null) => (plan.isPro ? profiles : profiles.filter((p) => p.id === currentId));
  const linkUrl = link?.inviteLinkNonce ? bandLinkUrl(await getPublicBaseUrl(), link.inviteLinkNonce) : null;

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title="Usuários"
        description={
          canEdit
            ? "Quem tem acesso a esta banda no app: integrantes, empresário, produção, selo… Quem já tem conta ganha acesso na hora; quem não tem recebe um convite para se cadastrar."
            : "Quem tem acesso a esta banda no app."
        }
      >
        <Badge>
          {members.length} {members.length === 1 ? "usuário" : "usuários"}
        </Badge>
      </PageHeader>

      <div className="flex flex-col gap-8">
        <Table
          caption="Usuários da banda"
          headers={[
            { label: "Nome" },
            { label: "Email" },
            { label: "Acesso" },
            { label: "Situação" },
            ...(canEdit ? [{ label: "Ações", align: "right" as const }] : []),
          ]}
        >
          {members.map((m) => {
            const status = memberStatus(m, now);
            const isSelf = m.userId === userId;
            return (
              <Tr key={m.id}>
                <Td label="Nome" strong>
                  {m.user?.name ?? m.name}
                  {isSelf ? <span className="ml-1 font-normal text-fg-subtle">(você)</span> : null}
                </Td>
                <Td label="Email">{m.user?.email ?? m.email}</Td>
                <Td label="Acesso">
                  <Badge tone={BAND_ROLE_TONES[m.role]}>{accessLabel(m.role, m.profile?.name)}</Badge>
                </Td>
                <Td label="Situação">
                  <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
                </Td>
                {canEdit ? (
                  <Td label="Ações" align="right">
                    <MemberActions
                      member={{
                        id: m.id,
                        name: m.user?.name ?? m.name,
                        email: m.email,
                        role: m.role,
                        profileId: m.profileId,
                        pending: !m.userId,
                      }}
                      profiles={profilesFor(m.profileId)}
                      isSelf={isSelf}
                      blockReason={lastAdminBlock(members, m, {
                        type: "remove",
                      })}
                    />
                  </Td>
                ) : null}
              </Tr>
            );
          })}
        </Table>

        {canEdit && link ? (
          <Card
            title="Link de convite da banda"
            description="Um link só para mandar no grupo da banda: cada pessoa cria a conta (ou entra) e já ganha acesso à banda."
          >
            <BandInviteLinkPanel
              url={linkUrl}
              role={link.inviteLinkRole}
              profileId={link.inviteLinkProfileId}
              profiles={profilesFor(link.inviteLinkProfileId)}
            />
          </Card>
        ) : null}

        {canEdit ? (
          <Card
            title="Adicionar usuário"
            description="Informe o email que a pessoa usa (ou vai usar) para entrar no app."
          >
            <AddMemberForm profiles={profilesFor(null)} />
          </Card>
        ) : null}
      </div>
    </div>
  );
}
