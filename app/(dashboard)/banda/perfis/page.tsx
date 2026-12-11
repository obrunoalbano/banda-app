import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AddIcon, ShieldIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { PROFILE_LEVEL_SELECT } from "@/lib/band-profiles";
import { profileSummary } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireBandAdmin } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Perfis de acesso" };

/** Perfis de acesso da banda (só administradores): o que cada perfil vê e edita, por módulo. */
export default async function PerfisPage() {
  const { bandId } = await requireBandAdmin("/banda");
  const profiles = await prisma.bandProfile.findMany({
    where: { bandId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, ...PROFILE_LEVEL_SELECT, _count: { select: { members: true } } },
  });

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title="Perfis de acesso"
        description="Defina o que cada integrante pode ver e editar em cada módulo. Escolha o perfil de cada pessoa em Integrantes."
        actions={
          <ButtonLink href="/banda/perfis/novo" icon={AddIcon}>
            Novo perfil
          </ButtonLink>
        }
      />

      <div className="flex flex-col gap-8">
        {profiles.length === 0 ? (
          <EmptyState
            icon={ShieldIcon}
            title="Nenhum perfil criado"
            description="Crie perfis como “Músico” (vê shows e ensaios) ou “Produção” (edita contatos e financeiro) para dar a cada integrante só o acesso de que precisa."
            action={{ href: "/banda/perfis/novo", label: "Criar perfil", primary: true }}
          />
        ) : (
          <Table
            caption="Perfis de acesso"
            headers={[{ label: "Perfil" }, { label: "Módulos" }, { label: "Integrantes", align: "right" }]}
          >
            {profiles.map((p) => (
              <Tr key={p.id}>
                <Td label="Perfil" strong>
                  <RowLink href={`/banda/perfis/${p.id}/editar`}>{p.name}</RowLink>
                </Td>
                <Td label="Módulos">{profileSummary(p)}</Td>
                <Td label="Integrantes" numeric>
                  {p._count.members}
                </Td>
              </Tr>
            ))}
          </Table>
        )}

        <Card title="Acessos padrão" description="Sempre disponíveis, além dos perfis criados aqui." muted>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="flex items-center gap-2 font-medium text-fg">
                <Badge tone="info">Administrador</Badge>
              </dt>
              <dd className="mt-1 text-fg-muted">
                Edita todos os módulos e é o único que gerencia integrantes, perfis e o link de convite.
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 font-medium text-fg">
                <Badge>Visualizador</Badge>
              </dt>
              <dd className="mt-1 text-fg-muted">Vê todos os módulos, sem alterar nada.</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
