import { RequestList } from "@/components/contractor/RequestList";
import { VenueSelect } from "@/components/contractor/VenueSelect";
import { chipClass } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { LeadIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { SEARCH_PATH } from "@/lib/contractor-search";
import { listRequests, requireContractor } from "@/lib/contractor-query";
import { groupRequests } from "@/lib/contractor-requests";
import { formatSentAt } from "@/lib/format";
import { todayDateOnly } from "@/lib/shows";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Meus pedidos" };

const VIEWS = [
  { value: "", label: "Todos" },
  { value: "abertos", label: "Em aberto" },
  { value: "contratados", label: "Contratados" },
] as const;

type PageProps = { searchParams: Promise<{ ver?: string; casa?: string }> };

export default async function PedidosPage({ searchParams }: PageProps) {
  const [{ id, venues }, sp] = await Promise.all([requireContractor(), searchParams]);
  const view = VIEWS.find((v) => v.value && v.value === sp.ver)?.value ?? "";
  const casa = venues.find((v) => v.id === sp.casa)?.id ?? "";
  const requests = await listRequests(id, casa ? { venueId: casa } : {});

  const hired = requests.filter((r) => r.hiredAt).length;
  const counts = { "": requests.length, abertos: requests.length - hired, contratados: hired };
  const now = new Date();
  // Agrupa tudo antes de filtrar: a data continua "fechada" mesmo olhando só os pedidos em aberto.
  const groups = groupRequests(requests, { today: todayDateOnly(now), sentLabel: (d) => formatSentAt(d, now) })
    .map((g) => ({ ...g, items: g.items.filter((i) => !view || i.hired === (view === "contratados")) }))
    .filter((g) => g.items.length);
  const href = (ver: string) => {
    const q = new URLSearchParams({ ...(ver && { ver }), ...(casa && { casa }) });
    return q.size ? `/contratante/pedidos?${q}` : "/contratante/pedidos";
  };

  return (
    <div className={containerClass}>
      <PageHeader
        title="Meus pedidos"
        description="Os pedidos para a mesma data ficam juntos. Fechou com uma banda? Marque como contratado e o show entra na agenda."
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Situação dos pedidos">
          <ul className="flex flex-wrap gap-2">
            {VIEWS.map((v) => (
              <li key={v.value}>
                <Link
                  href={href(v.value)}
                  aria-current={v.value === view ? "page" : undefined}
                  className={chipClass(v.value === view)}
                >
                  {v.label} ({counts[v.value]})
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {venues.length ? <VenueSelect venues={venues} value={casa} params={view ? { ver: view } : {}} /> : null}
      </div>
      {/* A lista fica montada mesmo vazia: o aviso com "Desfazer" aparece depois de remover o último pedido. */}
      <RequestList groups={groups} />
      {groups.length ? null : (
        <EmptyState
          icon={LeadIcon}
          title="Nenhum pedido aqui"
          description="Mude o filtro ou peça contato a uma banda na busca."
          action={{ href: SEARCH_PATH, label: "Buscar bandas" }}
        />
      )}
    </div>
  );
}
