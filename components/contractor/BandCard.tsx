import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/styles";
import { BAND_TYPE_LABELS, sortBandTypes } from "@/lib/band-type";
import { bandInitial, type BandCardData } from "@/lib/contractor-search";

/** Banda na busca do contratante (e a prévia em Dados da banda, sem link). O card inteiro é clicável. */
export function BandCard({ band, href, titleAs: Title = "h2" }: { band: BandCardData; href?: string; titleAs?: "h2" | "h3" }) {
  return (
    <article
      className={cx(
        "relative flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface",
        href && "group hover:border-line-strong",
      )}
    >
      <div className="aspect-video bg-surface-sunken">
        {band.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagem já reduzida no envio (EPK ou logo)
          <img
            src={band.imageUrl}
            alt={band.imageKind === "logo" ? `Logo de ${band.name}` : `Foto de ${band.name}`}
            loading="lazy"
            className={cx("size-full", band.imageKind === "logo" ? "object-contain p-5" : "object-cover")}
          />
        ) : (
          <span className="flex size-full items-center justify-center text-3xl font-semibold text-fg-subtle" aria-hidden>
            {bandInitial(band.name)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div>
          <Title className="break-words text-base font-semibold text-fg">
            {href ? (
              <Link href={href} className="underline-offset-2 after:absolute after:inset-0 group-hover:underline">
                {band.name}
              </Link>
            ) : (
              band.name
            )}
          </Title>
          <p className="mt-0.5 text-sm text-fg-muted">{band.city ? `${band.city}/${band.state}` : "Cidade não informada"}</p>
        </div>
        {band.types.length ? (
          <div className="flex flex-wrap gap-1.5">
            {sortBandTypes(band.types).map((t) => (
              <Badge key={t}>{BAND_TYPE_LABELS[t]}</Badge>
            ))}
          </div>
        ) : null}
        <p className="text-xs text-fg-subtle">{band.info}</p>
      </div>
    </article>
  );
}
