"use client";

import { ReviewForm } from "@/components/contractor/ReviewForm";
import { Stars } from "@/components/reviews/Stars";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cx, linkClass } from "@/components/ui/styles";
import { showToast } from "@/components/ui/Toast";
import type { TestimonialStatus } from "@/app/generated/prisma/enums";
import { bandInitial, type BandCardData } from "@/lib/contractor-search";
import { TESTIMONIAL_STATUS } from "@/lib/reviews";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type HiredBandItem = {
  key: string;
  /** `null` = a banda não existe mais: sem avaliação. */
  bandId: string | null;
  name: string;
  /** Só de banda que ainda está na busca. */
  card: BandCardData | null;
  shows: { label: string; dateLabel: string; date: string }[];
  countLabel: string;
  review: {
    stars: number | null;
    quote: string | null;
    role: string | null;
    testimonialStatus: TestimonialStatus | null;
  } | null;
  /** Dia em que a avaliação abre; `null` = já houve show, pode avaliar. */
  reviewOpensLabel: string | null;
  /** Assinatura sugerida no primeiro depoimento. */
  suggestedRole: string;
};

/** Bandas contratadas: shows, avaliação e novo pedido. */
export function HiredBandList({ bands }: { bands: HiredBandItem[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {bands.map((band) => (
        <HiredBandRow key={band.key} band={band} />
      ))}
    </ul>
  );
}

function HiredBandRow({ band }: { band: HiredBandItem }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const { card, review } = band;
  const href = card ? `/contratante/bandas/${card.slug}?de=contratadas` : null;
  const status = review?.testimonialStatus ? TESTIMONIAL_STATUS[review.testimonialStatus] : null;

  return (
    <li className="rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-4">
        <div className="size-16 shrink-0 overflow-hidden rounded-md bg-surface-sunken sm:size-20">
          {card?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagem já reduzida no envio (EPK ou logo)
            <img
              src={card.imageUrl}
              alt=""
              loading="lazy"
              className={cx("size-full", card.imageKind === "logo" ? "object-contain p-2" : "object-cover")}
            />
          ) : (
            <span aria-hidden className="flex size-full items-center justify-center text-2xl font-semibold text-fg-subtle">
              {bandInitial(band.name)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 text-sm">
          <h2 className="break-words text-base font-semibold text-fg">
            {href ? (
              <Link href={href} className="underline-offset-2 hover:underline">
                {band.name}
              </Link>
            ) : (
              band.name
            )}
          </h2>
          <p className="text-fg-muted">
            {card ? `${card.city}/${card.state}` : "Não está mais na busca"}, {band.countLabel}
          </p>
          <ul className="mt-1 text-fg">
            {band.shows.map((s) => (
              <li key={s.label} className="tabular">
                {s.label}:{" "}
                <Link href={`/contratante/agenda?dia=${s.date}`} className={linkClass}>
                  {s.dateLabel}
                </Link>
              </li>
            ))}
          </ul>
          {band.bandId && band.reviewOpensLabel ? (
            <p className="tabular mt-1 text-fg-muted">Você pode avaliar a partir de {band.reviewOpensLabel}</p>
          ) : null}
        </div>
      </div>

      {review && !editing ? (
        <div className="mt-4 border-t border-line pt-4 text-sm">
          <h3 className="sr-only">Sua avaliação</h3>
          {review.stars === null ? null : (
            <p className="flex items-center gap-2 text-fg-muted">
              Sua nota <Stars value={review.stars} />
            </p>
          )}
          {review.quote && status ? (
            <div className={review.stars === null ? undefined : "mt-3"}>
              <Badge tone={status.tone}>{status.label}</Badge>
              <p className="mt-2 max-w-prose whitespace-pre-line break-words text-fg">“{review.quote}”</p>
              {review.role ? <p className="mt-1 break-words text-fg-muted">{review.role}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {editing && band.bandId ? (
        <ReviewForm
          bandId={band.bandId}
          saved={!!review}
          initial={{
            stars: review?.stars ?? null,
            quote: review?.quote ?? "",
            role: review?.quote ? (review.role ?? "") : band.suggestedRole,
          }}
          onCancel={() => setEditing(false)}
          onDone={(message) => {
            setEditing(false);
            showToast(message);
            router.refresh();
          }}
        />
      ) : band.bandId ? (
        <div className="mt-4 flex flex-wrap gap-3">
          {band.reviewOpensLabel ? null : (
            <Button
              variant="secondary"
              onClick={() => setEditing(true)}
              aria-label={`${review ? "Alterar avaliação de" : "Avaliar"} ${band.name}`}
            >
              {review ? "Alterar avaliação" : "Avaliar"}
            </Button>
          )}
          {href ? (
            <ButtonLink href={`${href}#pedir`} variant={band.reviewOpensLabel ? "secondary" : "ghost"} aria-label={`Pedir outra data a ${band.name}`}>
              Pedir outra data
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
