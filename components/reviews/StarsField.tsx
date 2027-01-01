"use client";

import { useId } from "react";
import { StarIcon } from "@/components/ui/icons";
import { cx, hintClass, labelClass } from "@/components/ui/styles";
import { MAX_STARS, starsLabel } from "@/lib/reviews";

/** Escolha da nota de 0 a 5. Botões de opção de verdade: funciona com teclado. `null` = sem nota. */
export function StarsField({
  label,
  hint,
  value,
  onValueChange,
  required,
}: {
  label: string;
  hint?: string;
  value: number | null;
  onValueChange: (value: number | null) => void;
  /** Nota obrigatória: depois de escolher, só dá para trocar. */
  required?: boolean;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={hint ? `${id}-hint` : undefined}>
      <legend className={labelClass}>{label}</legend>
      <div className="mt-1 flex flex-wrap items-center gap-x-3">
        <div className="-ml-2 flex items-center">
          {Array.from({ length: MAX_STARS + 1 }, (_, stars) => (
            <label
              key={stars}
              className="flex size-11 cursor-pointer items-center justify-center rounded-md has-focus-visible:ring-2 has-focus-visible:ring-focus"
            >
              <input
                type="radio"
                name={id}
                value={stars}
                checked={value === stars}
                onChange={() => onValueChange(stars)}
                aria-label={stars === 1 ? "1 estrela" : `${stars} estrelas`}
                className="sr-only"
              />
              {stars === 0 ? (
                <span
                  aria-hidden
                  className={cx(
                    "tabular flex size-7 items-center justify-center rounded-full border text-sm font-medium",
                    value === 0 ? "border-primary bg-primary text-on-primary" : "border-line-strong text-fg-muted",
                  )}
                >
                  0
                </span>
              ) : (
                <StarIcon
                  aria-hidden
                  className={cx("size-7", value !== null && stars <= value ? "fill-current text-fg" : "text-fg-subtle")}
                />
              )}
            </label>
          ))}
        </div>
        <p className="tabular text-sm text-fg-muted" aria-live="polite">
          {value === null ? "Sem nota" : starsLabel(value)}
        </p>
        {value === null || required ? null : (
          <button
            type="button"
            onClick={() => onValueChange(null)}
            className="min-h-11 text-sm font-medium text-fg underline underline-offset-2 hover:no-underline"
          >
            Tirar a nota
          </button>
        )}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
