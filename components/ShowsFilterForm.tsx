"use client";

import { useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { FilterBar, FilterField } from "@/components/ui/FilterBar";
import { inputSmClass } from "@/components/ui/styles";
import { monthLabel } from "@/lib/format";

type ShowsFilterFormProps = {
  venues: Array<{ id: string; name: string }>;
  /** Anos com show (mais recente primeiro). */
  years: number[];
  /** Meses com show por ano (chave = ano). O select de mês acompanha o ano escolhido, sem aplicar antes. */
  monthsByYear: Record<string, number[]>;
  defaultVenueId: string;
  defaultAno: string;
  defaultMes: string;
  /** Link rápido para filtrar ano/mês atual (preserva casa se houver). */
  mesShortcutHref: string;
};

export function ShowsFilterForm({
  venues,
  years,
  monthsByYear,
  defaultVenueId,
  defaultAno,
  defaultMes,
  mesShortcutHref,
}: ShowsFilterFormProps) {
  const [ano, setAno] = useState(defaultAno);
  const months = ano ? (monthsByYear[ano] ?? []) : [];

  return (
    <FilterBar
      clearHref="/shows"
      extraActions={
        <ButtonLink href={mesShortcutHref} variant="secondary">
          Mês atual
        </ButtonLink>
      }
    >
      <FilterField id="filtro-casa" label="Casa de show">
        <select id="filtro-casa" name="casaId" defaultValue={defaultVenueId} className={inputSmClass}>
          <option value="">Todas</option>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </FilterField>
      <FilterField id="filtro-ano" label="Ano" minWidth={140}>
        <select
          id="filtro-ano"
          name="ano"
          value={ano}
          onChange={(e) => setAno(e.target.value)}
          className={inputSmClass}
        >
          <option value="">Todos os anos</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </FilterField>
      <FilterField id="filtro-mes" label="Mês" minWidth={160}>
        {/* `key`: ao trocar o ano, volta para "Todos os meses". */}
        <select
          key={ano}
          id="filtro-mes"
          name="mes"
          defaultValue={ano === defaultAno ? defaultMes : ""}
          className={inputSmClass}
          disabled={!ano}
        >
          <option value="">{ano ? "Todos os meses" : "Escolha o ano"}</option>
          {months.map((m) => (
            <option key={m} value={String(m).padStart(2, "0")}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
      </FilterField>
    </FilterBar>
  );
}
