import styles from "@/components/contractor/BandCover.module.css";
import { BandVideo } from "@/components/contractor/BandVideo";
import { ContactRequestForm } from "@/components/contractor/ContactRequestForm";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { BackIcon, ExternalLinkIcon, LocationIcon, PhoneIcon, StarIcon, WhatsappIcon } from "@/components/ui/icons";
import { containerClass, cx, subtleLinkClass } from "@/components/ui/styles";
import { BAND_TYPE_LABELS, sortBandTypes } from "@/lib/band-type";
import { getVisibleBand, requireContractor } from "@/lib/contractor-query";
import { capitalize, EVENT_TYPES, hourLabel, type EventType } from "@/lib/contractor-requests";
import { bandInitial, SEARCH_PATH } from "@/lib/contractor-search";
import { releaseParagraphs } from "@/lib/epk";
import { getPublicEpk } from "@/lib/epk-query";
import { CONTRACTOR_REQUESTS } from "@/lib/features";
import { formatDayMonthWeekday, whatsappHref } from "@/lib/format";
import { whatsappMessageHref } from "@/lib/outreach";
import { getPublicAgenda } from "@/lib/public-agenda-query";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { averageLabel, MAX_STARS, ratingCountLabel } from "@/lib/reviews";
import { parseDateOnly, todayDateOnly, toDateOnlyString } from "@/lib/shows";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const band = await getVisibleBand((await params).slug);
  return { title: band?.name ?? "Banda não encontrada" };
}

const SHOWS_LIMIT = 10;

/** Data, tipo, lugar e mensagem do último pedido, se a data ainda não passou. */
async function lastRequest(contractorId: string) {
  const last = await prisma.contactRequest.findFirst({
    where: { contractorId, removedAt: null, hiredAt: null, eventDate: { gte: todayDateOnly() } },
    orderBy: { createdAt: "desc" },
    select: { eventDate: true, eventType: true, state: true, city: true, message: true, venueId: true },
  });
  return last && { ...last, eventDate: toDateOnlyString(last.eventDate) };
}

export default async function BandaPage({ params, searchParams }: PageProps) {
  const [contractor, { slug }, sp] = await Promise.all([requireContractor(), params, searchParams]);
  const fromHired = sp.de === "contratadas";
  const back = typeof sp.uf === "string" ? searchQuery(sp) : "";
  const backLink = (
    <Link
      href={fromHired ? "/contratante/contratadas" : `${SEARCH_PATH}${back}`}
      className={cx(subtleLinkClass, "mb-5 inline-flex min-h-11 items-center gap-1.5 text-sm sm:min-h-0")}
    >
      <BackIcon className="size-4" aria-hidden />
      {fromHired ? "Voltar às contratadas" : "Voltar à busca"}
    </Link>
  );
  if (!rateLimit(`contractor-search:${contractor.id}`, RATE_LIMITS.contractorSearch).ok) {
    return (
      <div className={containerClass}>
        {backLink}
        <Alert>Muitas páginas abertas em pouco tempo. Aguarde alguns minutos e tente de novo.</Alert>
      </div>
    );
  }

  const band = await getVisibleBand(slug);
  if (!band) notFound();
  const [epk, agenda, last] = await Promise.all([
    getPublicEpk(band.slug),
    getPublicAgenda(band.slug, SHOWS_LIMIT + 10),
    CONTRACTOR_REQUESTS ? lastRequest(contractor.id) : null,
  ]);
  // A banda escolhe se a nota aparece (opção do EPK).
  const rating = epk?.rating;
  const shows = (agenda?.shows ?? []).filter((s) => s.status === "scheduled").slice(0, SHOWS_LIMIT);
  const paragraphs = releaseParagraphs(epk?.release);
  const cover = epk?.cover;
  const { venues } = contractor;

  const phoneHref = whatsappHref(band.phone);

  // "Buscar para" da busca: a casa escolhida já vem marcada no pedido.
  const venue = typeof sp.casa === "string" ? venues.find((v) => v.id === sp.casa) : undefined;
  const reuse = last && (!venue || last.venueId === venue.id) ? last : null;
  const reusedVenue = reuse && venues.find((v) => v.id === reuse.venueId);
  const initial = {
    venueId: (venue ?? reusedVenue)?.id ?? (reuse ? "" : (venues[0]?.id ?? "")),
    eventDate: reuse?.eventDate ?? "",
    eventType: EVENT_TYPES.find((t) => t === reuse?.eventType) ?? ("" as EventType | ""),
    state: reuse?.state ?? contractor.state,
    city: reuse?.city ?? contractor.city,
    message: reuse?.message ?? "",
  };

  return (
    <div className={containerClass}>
      {backLink}
      {cover ? (
        <div className={styles.capa}>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem já gerada em dois tamanhos no envio */}
          <img src={cover.large} alt="" style={{ objectPosition: `50% ${cover.focus}%` }} />
          <div className={styles.texto}>
            <h1>{band.name}</h1>
            {epk.tagline ? <p>{epk.tagline}</p> : null}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-4 rounded-lg border border-line bg-surface-muted p-4 sm:p-6">
          {band.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- PNG já reduzido no envio
            <img
              src={`/contratante/bandas/${band.slug}/logo?v=${band.logo.updatedAt.getTime()}`}
              alt=""
              className="size-20 shrink-0 object-contain"
            />
          ) : (
            <span
              aria-hidden
              className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-3xl font-semibold text-fg-subtle"
            >
              {bandInitial(band.name)}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-semibold text-fg">{band.name}</h1>
            {epk?.tagline ? <p className="mt-1 text-fg-muted">{epk.tagline}</p> : null}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="flex items-center gap-1.5 text-sm font-medium text-fg">
            <LocationIcon className="size-4 text-fg-subtle" aria-hidden />
            {band.city}/{band.state}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sortBandTypes(band.types).map((t) => (
              <Badge key={t}>{BAND_TYPE_LABELS[t]}</Badge>
            ))}
          </div>
          {rating ? (
            <p className="tabular flex items-center gap-1.5 text-sm text-fg">
              <StarIcon className="size-4 fill-current" aria-hidden />
              {averageLabel(rating.average)} de {MAX_STARS}, em {ratingCountLabel(rating.count)}
            </p>
          ) : null}
          {CONTRACTOR_REQUESTS && !band.contractorShowPhone ? null : (
            <p className="tabular flex items-center gap-1.5 text-sm text-fg">
              <PhoneIcon className="size-4 text-fg-subtle" aria-hidden />
              {band.phone}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {CONTRACTOR_REQUESTS ? (
            <ButtonLink href="#pedir" className="lg:hidden">
              Pedir contato
            </ButtonLink>
          ) : phoneHref ? (
            <ButtonLink
              href={whatsappMessageHref(phoneHref, "Olá! Encontrei vocês no banda app e quero falar sobre um show.")}
              icon={WhatsappIcon}
              target="_blank"
              rel="noopener noreferrer"
            >
              Chamar no WhatsApp
            </ButtonLink>
          ) : null}
          {epk ? (
            <ButtonLink
              href={`/b/${band.slug}/epk`}
              variant="secondary"
              icon={ExternalLinkIcon}
              target="_blank"
              rel="noopener"
            >
              Abrir o EPK
            </ButtonLink>
          ) : null}
        </div>
      </div>

      <div className={cx("mt-6 grid items-start gap-8", CONTRACTOR_REQUESTS && "lg:grid-cols-[minmax(0,1fr)_24rem]")}>
        <div className="flex min-w-0 flex-col gap-8">
          {paragraphs.length ? (
            <section aria-labelledby="sobre">
              <h2 id="sobre" className="text-base font-semibold text-fg">
                Sobre a banda
              </h2>
              <div className="mt-2 flex max-w-prose flex-col gap-3 break-words leading-relaxed text-fg-muted">
                {paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ) : null}
          {epk?.videos.length ? (
            <section aria-labelledby="videos">
              <h2 id="videos" className="text-base font-semibold text-fg">
                Vídeos
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {epk.videos.map((v) => (
                  <BandVideo key={v.id} video={v} />
                ))}
              </div>
            </section>
          ) : null}
          <section aria-labelledby="shows">
            <h2 id="shows" className="text-base font-semibold text-fg">
              Próximos shows
            </h2>
            {shows.length ? (
              <ul className="mt-1 divide-y divide-line text-sm">
                {shows.map((s) => (
                  <li key={s.id} className="flex gap-4 py-3">
                    <time dateTime={s.date} className="tabular w-24 shrink-0 font-medium text-fg">
                      {capitalize(formatDayMonthWeekday(parseDateOnly(s.date)!))}
                    </time>
                    <span className="min-w-0">
                      <span className="block break-words text-fg">{s.title}</span>
                      <span className="block text-fg-muted">
                        {[s.city && `${s.city}/${s.state}`, hourLabel(s.time)].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-fg-muted">A banda não tem shows na agenda pública.</p>
            )}
          </section>
        </div>
        {CONTRACTOR_REQUESTS ? (
          <ContactRequestForm
            band={{ slug: band.slug, name: band.name }}
            venues={venues}
            initial={initial}
            reused={!!reuse}
            minDate={toDateOnlyString(todayDateOnly())}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Filtros com que a pessoa chegou, para voltar à mesma busca. */
function searchQuery(sp: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const key of ["uf", "cidade", "tipo", "q", "casa"]) {
    const value = sp[key];
    if (typeof value === "string") q.set(key, value.slice(0, 120));
  }
  return `?${q}`;
}
