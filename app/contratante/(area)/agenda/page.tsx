import { HiredAgenda } from "@/components/contractor/HiredAgenda";
import { VenueSelect } from "@/components/contractor/VenueSelect";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { listRequests, requireContractor } from "@/lib/contractor-query";
import { parseDateOnly, todayDateOnly, toDateOnlyString } from "@/lib/shows";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Agenda" };

type PageProps = { searchParams: Promise<{ casa?: string; dia?: string }> };

export default async function AgendaPage({ searchParams }: PageProps) {
  const [{ id, venues }, sp] = await Promise.all([requireContractor(), searchParams]);
  const casa = venues.find((v) => v.id === sp.casa)?.id ?? "";
  const day = typeof sp.dia === "string" && parseDateOnly(sp.dia) ? sp.dia : "";
  const requests = await listRequests(id, { hiredAt: { not: null }, ...(casa && { venueId: casa }) });
  const shows = requests
    .flatMap((r) =>
      r.hiredDate
        ? [
            {
              id: r.id,
              bandName: r.bandName,
              eventType: r.eventType,
              date: toDateOnlyString(r.hiredDate),
              startTime: r.startTime ?? "",
              endTime: r.endTime ?? "",
              place: r.place ?? "",
              valueCents: r.valueCents,
            },
          ]
        : [],
    )
    .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));

  return (
    <div className={containerClass}>
      <PageHeader
        title="Agenda"
        description={venues.length ? "Os shows contratados para todas as suas casas." : "Os shows que você contratou."}
      />
      {venues.length ? (
        <div className="mb-6">
          <VenueSelect venues={venues} value={casa} />
        </div>
      ) : null}
      {/* Trocar de casa ou chegar por "Ver na agenda" recomeça no mês certo. */}
      <HiredAgenda key={`${casa}|${day}`} shows={shows} today={toDateOnlyString(todayDateOnly())} day={day} />
    </div>
  );
}
