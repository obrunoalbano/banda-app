import type { Prisma } from "@/app/generated/prisma/client";
import { ContractorStatus } from "@/components/admin/ContractorStatus";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterBar, FilterField } from "@/components/ui/FilterBar";
import { AccountIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination, pageArgs, parsePage } from "@/components/ui/Pagination";
import { containerClass, inputSmClass, linkClass } from "@/components/ui/styles";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { formatDateOnly } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireAdminId } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Contratantes" };

type PageProps = { searchParams: Promise<{ q?: string; situacao?: string; pagina?: string }> };

const PATH = "/admin/usuarios/contratantes";
const SITUACOES = {
  ativas: { label: "Ativas", where: { disabledAt: null, emailVerifiedAt: { not: null } } },
  pendentes: { label: "Email não confirmado", where: { disabledAt: null, emailVerifiedAt: null } },
  desativadas: { label: "Desativadas", where: { disabledAt: { not: null } } },
} satisfies Record<string, { label: string; where: Prisma.ContractorWhereInput }>;

/** Contas de contratante (quem busca bandas em /contratante). */
export default async function AdminContratantesPage({ searchParams }: PageProps) {
  await requireAdminId();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const situacao = sp.situacao && sp.situacao in SITUACOES ? (sp.situacao as keyof typeof SITUACOES) : undefined;
  const page = parsePage(sp.pagina);

  const where: Prisma.ContractorWhereInput = {
    ...(situacao && SITUACOES[situacao].where),
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const [total, filtered, contractors] = await Promise.all([
    prisma.contractor.count(),
    prisma.contractor.count({ where }),
    prisma.contractor.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        city: true,
        state: true,
        createdAt: true,
        disabledAt: true,
        emailVerifiedAt: true,
        _count: { select: { requests: true } },
      },
      ...pageArgs(page),
    }),
  ]);

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Usuários"
        title="Contratantes"
        description="Pessoas e casas de show que buscam bandas e pedem contato."
      >
        <Badge>{total === 1 ? "1 contratante" : `${total} contratantes`}</Badge>
      </PageHeader>

      {total > 0 ? (
        <FilterBar clearHref={PATH}>
          <FilterField id="f-q" label="Nome, email ou cidade">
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
        <EmptyState icon={AccountIcon} title="Nenhum contratante cadastrado" />
      ) : contractors.length === 0 ? (
        <EmptyState
          title="Nenhum contratante corresponde aos filtros"
          action={{ href: PATH, label: "Limpar filtros" }}
        />
      ) : (
        <>
          <Table
            caption="Contratantes"
            headers={[
              { label: "Nome" },
              { label: "Email" },
              { label: "Cidade" },
              { label: "Pedidos" },
              { label: "Criada em" },
              { label: "Situação" },
              { label: "Ações", align: "right" },
            ]}
          >
            {contractors.map((c) => (
              <Tr key={c.id}>
                <Td label="Nome" strong>
                  <RowLink href={`${PATH}/${c.id}`}>{c.name}</RowLink>
                </Td>
                <Td label="Email">{c.email}</Td>
                <Td label="Cidade">
                  {c.city}/{c.state}
                </Td>
                <Td label="Pedidos" numeric>
                  {c._count.requests}
                </Td>
                <Td label="Criada em" numeric>
                  {formatDateOnly(c.createdAt)}
                </Td>
                <Td label="Situação">
                  <ContractorStatus disabled={!!c.disabledAt} verified={!!c.emailVerifiedAt} />
                </Td>
                <Td label="Ações" align="right" cardHidden>
                  <Link href={`${PATH}/${c.id}`} className={linkClass} tabIndex={-1}>
                    Detalhes
                  </Link>
                </Td>
              </Tr>
            ))}
          </Table>
          <Pagination
            page={page}
            total={filtered}
            basePath={PATH}
            searchParams={{ ...(q && { q }), ...(situacao && { situacao }) }}
          />
        </>
      )}
    </div>
  );
}
