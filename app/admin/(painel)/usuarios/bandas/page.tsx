import type { Prisma } from "@/app/generated/prisma/client";
import { AccountStatus } from "@/components/admin/AccountStatus";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterBar, FilterField } from "@/components/ui/FilterBar";
import { AddIcon, BandIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination, pageArgs, parsePage } from "@/components/ui/Pagination";
import { containerClass, inputSmClass, linkClass } from "@/components/ui/styles";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { formatDateOnly } from "@/lib/format";
import { PLAN_SELECT } from "@/lib/plan-query";
import { planLabel, resolvePlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { requireAdminId } from "@/lib/session";
import { todayDateOnly } from "@/lib/shows";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Bandas" };

type PageProps = { searchParams: Promise<{ q?: string; situacao?: string; pagina?: string }> };

const SITUACOES = {
  ativas: { label: "Ativas", where: { disabledAt: null } },
  pediram: { label: "Pediram o Pro", where: { proRequestedAt: { not: null } } },
  desativadas: { label: "Desativadas", where: { disabledAt: { not: null } } },
} satisfies Record<string, { label: string; where: Prisma.BandWhereInput }>;

export default async function AdminBandasPage({ searchParams }: PageProps) {
  await requireAdminId();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const situacao = sp.situacao && sp.situacao in SITUACOES ? (sp.situacao as keyof typeof SITUACOES) : undefined;
  const page = parsePage(sp.pagina);

  const where: Prisma.BandWhereInput = {
    ...(situacao && SITUACOES[situacao].where),
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { members: { some: { email: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };
  const [total, requests, filtered, bands] = await Promise.all([
    prisma.band.count(),
    prisma.band.count({ where: SITUACOES.pediram.where }),
    prisma.band.count({ where }),
    prisma.band.findMany({
      where,
      // Pedidos por ordem de chegada; o resto, da banda mais nova para a mais antiga.
      orderBy: situacao === "pediram" ? { proRequestedAt: "asc" } : { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        ...PLAN_SELECT,
        disabledAt: true,
        proRequestedAt: true,
        members: { where: { role: "ADMIN", userId: { not: null } }, select: { email: true }, take: 3 },
        _count: { select: { members: true } },
      },
      ...pageArgs(page),
    }),
  ]);
  const filterParams: Record<string, string> = { ...(q && { q }), ...(situacao && { situacao }) };

  const today = todayDateOnly();

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Usuários"
        title="Bandas"
        description="Bandas da plataforma. Quem entra são as contas dos usuários de cada banda (Usuários → Contas)."
        actions={
          <ButtonLink href="/admin/usuarios/bandas/nova" icon={AddIcon}>
            Nova banda
          </ButtonLink>
        }
      >
        <Badge>{total} bandas</Badge>
      </PageHeader>

      {requests > 0 && situacao !== "pediram" ? (
        <Alert tone="info" className="mb-4">
          {requests === 1 ? "1 banda pediu" : `${requests} bandas pediram`} para assinar o Pro.{" "}
          <Link href="/admin/usuarios/bandas?situacao=pediram" className={linkClass}>
            Ver pedidos
          </Link>
        </Alert>
      ) : null}

      {total > 0 ? (
        <FilterBar clearHref="/admin/usuarios/bandas">
          <FilterField id="f-q" label="Nome ou email de usuário">
            <input id="f-q" name="q" defaultValue={q} className={inputSmClass} placeholder="Buscar…" />
          </FilterField>
          <FilterField id="f-sit" label="Situação" minWidth={170}>
            <select id="f-sit" name="situacao" defaultValue={situacao ?? ""} className={inputSmClass}>
              <option value="">Todas</option>
              {Object.entries(SITUACOES).map(([value, s]) => (
                <option key={value} value={value}>
                  {s.label}
                </option>
              ))}
            </select>
          </FilterField>
        </FilterBar>
      ) : null}

      {total === 0 ? (
        <EmptyState
          icon={BandIcon}
          title="Nenhuma banda cadastrada"
          action={{ href: "/admin/usuarios/bandas/nova", label: "Criar a primeira banda", primary: true }}
        />
      ) : bands.length === 0 ? (
        <EmptyState title="Nenhuma banda corresponde aos filtros" action={{ href: "/admin/usuarios/bandas", label: "Limpar filtros" }} />
      ) : (
        <>
          <Table
            caption="Bandas"
            headers={[
              { label: "Nome" },
              { label: "Administradores" },
              { label: "Usuários" },
              { label: "Criada em" },
              { label: "Plano" },
              { label: "Situação" },
              { label: "Ações", align: "right" },
            ]}
          >
            {bands.map((b) => (
              <Tr key={b.id}>
                <Td label="Nome" strong>
                  <RowLink href={`/admin/usuarios/bandas/${b.id}`}>
                    {b.name}
                  </RowLink>
                </Td>
                <Td label="Administradores">{b.members.map((m) => m.email).join(", ")}</Td>
                <Td label="Usuários" numeric>
                  {b._count.members}
                </Td>
                <Td label="Criada em" numeric>
                  {formatDateOnly(b.createdAt)}
                </Td>
                <Td label="Plano">
                  <span className="inline-flex flex-wrap gap-1.5">
                    <Badge>{planLabel(resolvePlan(b, today))}</Badge>
                    {b.proRequestedAt ? <Badge tone="warning">Pediu o Pro</Badge> : null}
                  </span>
                </Td>
                <Td label="Situação">
                  <AccountStatus disabled={!!b.disabledAt} provisional={false} />
                </Td>
                <Td label="Ações" align="right" cardHidden>
                  <Link href={`/admin/usuarios/bandas/${b.id}`} className={linkClass} tabIndex={-1}>
                    Detalhes
                  </Link>
                </Td>
              </Tr>
            ))}
          </Table>
          <Pagination page={page} total={filtered} basePath="/admin/usuarios/bandas" searchParams={filterParams} />
        </>
      )}
    </div>
  );
}

