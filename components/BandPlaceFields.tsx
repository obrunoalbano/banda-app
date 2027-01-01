"use client";

import { CitySelectFields } from "@/components/CitySelectFields";
import { CheckboxField, PhoneField } from "@/components/ui/fields";

type BandPlace = { state: string; city: string; contractorSearch: boolean; bandPhone: string };

/** Estado, cidade, WhatsApp e a escolha de aparecer na busca de contratantes (cadastro da banda). */
export function BandPlaceFields({
  value,
  onValueChange,
}: {
  value: BandPlace;
  onValueChange: (patch: Partial<BandPlace>) => void;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <CitySelectFields
          state={value.state}
          city={value.city}
          onChange={onValueChange}
          stateLabel="Estado da banda"
          cityLabel="Cidade da banda"
        />
      </div>
      <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface-muted p-3.5">
        <CheckboxField
          label="Aparecer na busca de contratantes"
          hint="Quem contrata vê nome, tipo, cidade, telefone, EPK e agenda publicados, e pede contato pelo app. Você muda isso em Dados da banda."
          checked={value.contractorSearch}
          onChange={(e) => onValueChange({ contractorSearch: e.target.checked })}
        />
        {value.contractorSearch ? (
          <PhoneField
            label="WhatsApp da banda"
            hint="Com DDD."
            required
            minLength={14}
            value={value.bandPhone}
            onValueChange={(bandPhone) => onValueChange({ bandPhone })}
          />
        ) : null}
      </div>
    </>
  );
}
