import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { AddIcon, VenueIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { listRequests, requireContractor } from "@/lib/contractor-query";
import { openRequestsLabel } from "@/lib/contractor-requests";
import { searchHref } from "@/lib/contractor-search";
import { formatDateOnlyWeekday, formatInteger } from "@/lib/format";
import { todayDateOnly } from "@/lib/shows";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Minhas casas" };

export default async function CasasPage() {
  const { id, venues } = await requireContractor();
  const requests = venues.length ? await listRequests(id, { venueId: { not: null } }) : [];
  const today = todayDateOnly();

  return (
    <div className={containerClass}>
      <PageHeader
        title="Minhas casas"
        description="Cada casa tem a própria cidade, os próprios pedidos e os próprios shows."
        actions={
          venues.length ? (
            <ButtonLink href="/contratante/casas/nova" icon={AddIcon}>
              Cadastrar casa
            </ButtonLink>
          ) : null
        }
      />
      {venues.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {venues.map((v) => {
            const own = requests.filter((r) => r.venueId === v.id);
            const open = own.filter((r) => !r.hiredAt && r.eventDate >= today).length;
            const next = own
              .flatMap((r) => (r.hiredDate && r.hiredDate >= today ? [{ band: r.bandName, date: r.hiredDate }] : []))
              .sort((a, b) => a.date.getTime() - b.date.getTime())[0];
            return (
              <li key={v.id} className="flex flex-wrap items-start justify-between gap-4 px-4 py-4 sm:px-5">
                <div className="min-w-0 text-sm">
                  <h2 className="break-words text-base font-semibold text-fg">{v.name}</h2>
                  <p className="mt-0.5 text-fg-muted">
                    {v.city}/{v.state}
                    {v.capacity ? `, ${formatInteger(v.capacity)} ${v.capacity === 1 ? "pessoa" : "pessoas"}` : ""}
                  </p>
                  <p className="mt-2 text-fg">
                    {next ? `Próximo show: ${next.band}, ${formatDateOnlyWeekday(next.date)}` : "Nenhum show contratado"}
                  </p>
                  <p className="text-fg-muted">{openRequestsLabel(open)}</p>
                </div>
                <div className="flex gap-3">
                  <ButtonLink
                    href={searchHref({ uf: v.state, cidade: v.city, casa: v.id })}
                    variant="secondary"
                    aria-label={`Buscar bandas para ${v.name}`}
                  >
                    Buscar bandas
                  </ButtonLink>
                  <ButtonLink
                    href={`/contratante/casas/${v.id}/editar`}
                    variant="secondary"
                    aria-label={`Alterar ${v.name}`}
                  >
                    Alterar
                  </ButtonLink>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={VenueIcon}
          title="Nenhuma casa cadastrada"
          description="É opcional. Para quem cuida de casas de show, a busca, os pedidos e a agenda ficam separados por casa."
          action={{ href: "/contratante/casas/nova", label: "Cadastrar casa", primary: true }}
        />
      )}
    </div>
  );
}
