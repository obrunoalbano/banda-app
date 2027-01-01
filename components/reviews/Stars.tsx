import { StarIcon } from "@/components/ui/icons";
import { cx } from "@/components/ui/styles";
import { MAX_STARS, starsLabel } from "@/lib/reviews";

/** Nota em estrelas (só leitura). O leitor de tela ouve "4 de 5 estrelas". */
export function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${starsLabel(value)} estrelas`} className="inline-flex gap-0.5">
      {Array.from({ length: MAX_STARS }, (_, i) => (
        <StarIcon key={i} aria-hidden className={cx("size-4", i < value ? "fill-current text-fg" : "text-line-strong")} />
      ))}
    </span>
  );
}
