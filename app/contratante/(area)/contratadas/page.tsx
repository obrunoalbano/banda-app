import { HiredBandList } from "@/components/contractor/HiredBandList";
import { EmptyState } from "@/components/ui/EmptyState";
import { HiredIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { formatDateOnly } from "@/lib/format";
import { listHiredBands } from "@/lib/review-query";
import { requireContractorId } from "@/lib/session";
import { toDateOnlyString } from "@/lib/shows";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Bandas contratadas" };

export default async function BandasContratadasPage() {
  const bands = await listHiredBands(await requireContractorId());
  const show = (label: string, date: Date | null) =>
    date ? [{ label, dateLabel: formatDateOnly(date), date: toDateOnlyString(date) }] : [];

  return (
    <div className={containerClass}>
      <PageHeader
        title="Bandas contratadas"
        description="Elas não aparecem na busca enquanto tiverem show na sua agenda. Depois do show, conte como foi: a avaliação aparece no EPK da banda."
      />
      {bands.length ? (
        <HiredBandList
          bands={bands.map((b) => ({
            key: b.bandId ?? b.name,
            bandId: b.bandId,
            name: b.name,
            card: b.card,
            shows: [...show("Próximo show", b.next), ...show("Último show", b.last)],
            countLabel: b.shows === 1 ? "1 show contratado" : `${b.shows} shows contratados`,
            review: b.review && {
              stars: b.review.stars,
              quote: b.review.quote,
              role: b.review.role,
              testimonialStatus: b.review.testimonialStatus,
            },
            reviewOpensLabel: b.reviewOpensOn && formatDateOnly(b.reviewOpensOn),
            suggestedRole: b.venueName ?? "",
          }))}
        />
      ) : (
        <EmptyState
          icon={HiredIcon}
          title="Nenhuma banda contratada"
          description="Fechou com uma banda? Em Meus pedidos, marque o pedido como contratado."
          action={{ href: "/contratante/pedidos", label: "Ver meus pedidos" }}
        />
      )}
    </div>
  );
}
