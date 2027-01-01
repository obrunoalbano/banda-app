"use client";

import { useEffect, useRef } from "react";
import type { BandType } from "@/app/generated/prisma/enums";
import { CheckboxField } from "@/components/ui/fields";
import { hintClass, labelClass } from "@/components/ui/styles";
import { BAND_TYPE_OPTIONS } from "@/lib/band-type";

/** Tipo da banda (pelo menos um, obrigatório): cadastro da banda e Dados da banda. */
export function BandTypesField({
  value,
  onValueChange,
  className,
}: {
  value: BandType[];
  onValueChange: (types: BandType[]) => void;
  className?: string;
}) {
  const ref = useRef<HTMLFieldSetElement>(null);
  const empty = value.length === 0;

  // `required` em cada caixa obrigaria a marcar todas: o aviso nativo vai só na primeira, enquanto nenhuma estiver marcada.
  useEffect(() => {
    ref.current?.querySelector("input")?.setCustomValidity(empty ? "Marque pelo menos um tipo de banda." : "");
  }, [empty]);

  return (
    <fieldset ref={ref} className={className}>
      <legend className={labelClass}>
        Tipo da banda
        <span className="text-fg-subtle" aria-hidden>
          {" "}*
        </span>
      </legend>
      <p className={hintClass}>Marque pelo menos um.</p>
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
        {BAND_TYPE_OPTIONS.map((o) => (
          <CheckboxField
            key={o.value}
            label={o.label}
            checked={value.includes(o.value)}
            onChange={(e) =>
              onValueChange(e.target.checked ? [...value, o.value] : value.filter((t) => t !== o.value))
            }
          />
        ))}
      </div>
    </fieldset>
  );
}
