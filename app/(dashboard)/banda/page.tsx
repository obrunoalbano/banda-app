import { BandForm } from "@/components/BandForm";
import { BandLogoField } from "@/components/BandLogoField";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AddIcon, MembersIcon } from "@/components/ui/icons";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { cacheShareLabel, formatPercentBps, percentTotalBps } from "@/lib/lineup";
import { listLineup } from "@/lib/lineup-query";
import { bandLogoUrl } from "@/lib/band-logo";
import { BAND_TYPE_LABELS } from "@/lib/band-type";
import { getOwnBandCard } from "@/lib/contractor-query";
import { DetailItem, DetailList } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Minha banda" };

export default async function BandaPage() {
  const { bandId, access } = await requireBandModule("configuracoes");
  const canEdit = canAccess(access, "configuracoes", "edit");
  // Parte do cachê de cada integrante: só com acesso ao Financeiro.
  const canSeeShare = canAccess(access, "financeiro");
  const [band, preview, lineup] = await Promise.all([
    prisma.band.findUnique({
      where: { id: bandId },
      select: {
        name: true,
        responsible: true,
        phone: true,
        types: true,
        state: true,
        city: true,
        contractorSearch: true,
        contractorShowPhone: true,
        logo: { select: { updatedAt: true } },
      },
    }),
    getOwnBandCard(bandId),
    listLineup(bandId),
  ]);
  if (!band || !preview) redirect("/bandas");
  const totalPercent = percentTotalBps(lineup);

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title="Dados da banda"
        description={canEdit ? "Nome, tipo, cidade e o que os contratantes veem." : "Informações da banda (somente leitura)."}
      />
      {canEdit ? (
        <BandForm
          preview={preview}
          initial={{
            name: band.name,
            types: band.types,
            state: band.state ?? "",
            city: band.city ?? "",
            responsible: band.responsible,
            phone: band.phone,
            contractorSearch: band.contractorSearch,
            contractorShowPhone: band.contractorShowPhone,
          }}
        />
      ) : (
        <DetailList>
          <DetailItem label="Nome da banda" wide>
            {band.name}
          </DetailItem>
          <DetailItem label="Tipo da banda" wide>
            {band.types.map((t) => BAND_TYPE_LABELS[t]).join(", ") || "Não informado"}
          </DetailItem>
          <DetailItem label="Cidade">{band.city ? `${band.city}/${band.state}` : "Não informada"}</DetailItem>
          <DetailItem label="Busca de contratantes">
            {band.contractorSearch ? "Aparece na busca" : "Não aparece na busca"}
          </DetailItem>
          <DetailItem label="Responsável">{band.responsible}</DetailItem>
          <DetailItem label="Telefone">{band.phone}</DetailItem>
        </DetailList>
      )}
      <Card
        title="Logo da banda"
        collapseId="banda:logo"
        description="Aparece no canto superior direito das imagens e PDFs gerados em Compartilhar (repertórios e shows)."
        className="mt-8 max-w-xl"
      >
        <BandLogoField logoUrl={bandLogoUrl(band.logo?.updatedAt)} canEdit={canEdit} />
      </Card>

      <section id="integrantes" className="mt-8 scroll-mt-20">
        <Card
          title="Integrantes"
          collapseId="banda:integrantes"
          description="A formação da banda: quem toca (ou trabalha) nos shows. Não é preciso ter acesso ao app — quem acessa fica em Usuários."
          actions={
            canEdit && lineup.length ? (
              <ButtonLink href="/banda/integrantes/novo" icon={AddIcon} variant="secondary" size="sm">
                Adicionar integrante
              </ButtonLink>
            ) : null
          }
        >
          {lineup.length === 0 ? (
            <EmptyState
              icon={MembersIcon}
              title="Nenhum integrante cadastrado"
              description="Cadastre a formação com instrumento e parte do cachê para ver a divisão do cachê em cada show."
              action={
                canEdit ? { href: "/banda/integrantes/novo", label: "Adicionar integrante", primary: true } : undefined
              }
            />
          ) : (
            <>
              <Table
                caption="Integrantes da banda"
                headers={[
                  { label: "Nome" },
                  { label: "Instrumento ou função" },
                  { label: "Usuário do app" },
                  ...(canSeeShare ? [{ label: "Cachê por show" }] : []),
                ]}
              >
                {lineup.map((m) => (
                  <Tr key={m.id}>
                    <Td label="Nome" strong>
                      {canEdit ? <RowLink href={`/banda/integrantes/${m.id}/editar`}>{m.name}</RowLink> : m.name}
                    </Td>
                    <Td label="Instrumento ou função">{m.instrument ?? "—"}</Td>
                    <Td label="Usuário do app">
                      {m.member ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="break-all">{m.member.email}</span>
                          {m.member.userId ? null : <Badge tone="warning">Convite pendente</Badge>}
                        </span>
                      ) : (
                        "—"
                      )}
                    </Td>
                    {canSeeShare ? <Td label="Cachê por show">{cacheShareLabel(m) ?? "Não definido"}</Td> : null}
                  </Tr>
                ))}
              </Table>
              {canSeeShare && totalPercent > 0 ? (
                <p className="mt-3 text-sm text-fg-muted">
                  Porcentagens somam {formatPercentBps(totalPercent)} do cachê; o restante (e os valores fixos) aparece
                  na divisão de cada show.
                </p>
              ) : null}
            </>
          )}
        </Card>
      </section>
    </div>
  );
}
