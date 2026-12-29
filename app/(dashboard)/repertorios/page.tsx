import { DuplicateRepertoireButton } from "@/components/repertoire/DuplicateRepertoireButton";
import { PlanNotice } from "@/components/plan/PlanNotice";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";
import { AddIcon, RepertoireIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass, linkClass } from "@/components/ui/styles";
import { Table, Td, Tr } from "@/components/ui/Table";
import { formatDateTimeShort } from "@/lib/format";
import { editableRepertoireIds } from "@/lib/plan-query";
import { FREE_LIMITS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Repertórios" };

export default async function RepertoriosPage() {
  const { bandId, access, plan } = await requireBandModule("administrativo");
  const canEdit = canAccess(access, "administrativo", "edit");
  const [editable, repertoires] = await Promise.all([
    editableRepertoireIds(bandId, plan),
    prisma.repertoire.findMany({
    where: { bandId },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      updatedAt: true,
      _count: { select: { songs: true, rehearsals: true } },
    },
    }),
  ]);
  const full = !plan.isPro && repertoires.length >= FREE_LIMITS.repertoires;
  const canCreate = canEdit && !full;

  return (
    <div className={containerClass}>
      <PageHeader
        title="Repertórios"
        description="Listas de músicas da banda, na ordem de tocar. Use nos ensaios."
        actions={
          canCreate ? (
            <ButtonLink href="/repertorios/novo" icon={AddIcon}>
              Novo repertório
            </ButtonLink>
          ) : null
        }
      />

      {canEdit && full ? (
        <PlanNotice className="mb-4">
          {repertoires.length > FREE_LIMITS.repertoires
            ? `No plano Grátis, ${FREE_LIMITS.repertoires} repertórios continuam editáveis. Os outros abrem só para leitura.`
            : `A banda já tem os ${FREE_LIMITS.repertoires} repertórios do plano Grátis. No Pro, não há limite.`}
        </PlanNotice>
      ) : null}

      {repertoires.length === 0 ? (
        <EmptyState
          icon={RepertoireIcon}
          title="Nenhum repertório ainda"
          description="Monte a lista de músicas (pelo link do Spotify ou à mão) e escolha a ordem."
          action={canEdit ? { href: "/repertorios/novo", label: "Criar repertório", primary: true } : undefined}
        />
      ) : (
        <Table
          caption="Repertórios da banda"
          headers={[
            { label: "Nome" },
            { label: "Músicas" },
            { label: "Ensaios" },
            { label: "Atualizado" },
            ...(canCreate ? [{ label: "Ações", align: "right" as const }] : []),
          ]}
        >
          {repertoires.map((r) => (
            <Tr key={r.id}>
              <Td label="Nome" strong>
                <Link href={`/repertorios/${r.id}`} className={linkClass}>
                  {r.name}
                </Link>
                {editable && !editable.has(r.id) ? (
                  <span className="ml-2">
                    <Badge>Só leitura</Badge>
                  </span>
                ) : null}
                {r.description ? (
                  <span className="mt-0.5 block truncate text-xs font-normal text-fg-subtle">{r.description}</span>
                ) : null}
              </Td>
              <Td label="Músicas" numeric>
                {r._count.songs}
              </Td>
              <Td label="Ensaios" numeric>
                {r._count.rehearsals}
              </Td>
              <Td label="Atualizado">{formatDateTimeShort(r.updatedAt)}</Td>
              {canCreate ? (
                <Td label="Ações" align="right">
                  <DuplicateRepertoireButton id={r.id} name={r.name} />
                </Td>
              ) : null}
            </Tr>
          ))}
        </Table>
      )}
    </div>
  );
}
