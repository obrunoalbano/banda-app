"use client";

import { inputClass, labelClass } from "@/components/ui/styles";
import { BRAZIL_UFS } from "@/lib/brazil-states";
import { BAND_TYPE_OPTIONS } from "@/lib/band-type";
import type { SearchFilters as Filters } from "@/lib/contractor-search";
import Form from "next/form";

/** Filtros da busca: as listas aplicam ao escolher; o nome, com Enter. Trocar o estado limpa a cidade. */
export function SearchFilters({ filters, cities, action }: { filters: Filters; cities: string[]; action: string }) {
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  // A cidade escolhida pode ainda não ter banda na busca: continua na lista para o filtro ser visível.
  const options =
    filters.cidade && !cities.includes(filters.cidade)
      ? [...cities, filters.cidade].sort((a, b) => a.localeCompare(b, "pt-BR"))
      : cities;
  return (
    <Form
      // Campos não controlados: recomeçam quando a URL muda por outro caminho (casa, "Ver todo o estado").
      key={`${filters.uf}|${filters.cidade}|${filters.tipo}|${filters.q}`}
      action={action}
      role="search"
      aria-label="Filtros"
      scroll={false}
      className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-surface p-4 sm:gap-4 sm:p-5 lg:grid-cols-4"
    >
      {filters.casa ? <input type="hidden" name="casa" value={filters.casa} /> : null}
      <div className="min-w-0">
        <label htmlFor="busca-uf" className={labelClass}>
          Estado
        </label>
        <select
          id="busca-uf"
          name="uf"
          defaultValue={filters.uf ?? ""}
          className={inputClass}
          onChange={(e) => {
            const city = e.currentTarget.form?.elements.namedItem("cidade");
            if (city instanceof HTMLSelectElement) city.value = "";
            submit(e);
          }}
        >
          <option value="">Todos</option>
          {BRAZIL_UFS.map((u) => (
            <option key={u.sigla} value={u.sigla}>
              {u.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <label htmlFor="busca-cidade" className={labelClass}>
          Cidade
        </label>
        <select
          id="busca-cidade"
          name="cidade"
          defaultValue={filters.cidade ?? ""}
          disabled={!filters.uf}
          className={inputClass}
          onChange={submit}
        >
          <option value="">Todas</option>
          {options.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <label htmlFor="busca-tipo" className={labelClass}>
          Tipo da banda
        </label>
        <select
          id="busca-tipo"
          name="tipo"
          defaultValue={filters.tipo ?? ""}
          className={inputClass}
          onChange={submit}
        >
          <option value="">Todos</option>
          {BAND_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <label htmlFor="busca-nome" className={labelClass}>
          Nome da banda
        </label>
        <input
          id="busca-nome"
          name="q"
          type="search"
          enterKeyHint="search"
          maxLength={80}
          defaultValue={filters.q ?? ""}
          className={inputClass}
          // Saiu do campo com o nome mudado: aplica, mesmo sem Enter (não há botão).
          onBlur={(e) => {
            if (e.currentTarget.value.trim() !== (filters.q ?? "")) e.currentTarget.form?.requestSubmit();
          }}
        />
      </div>
      <button type="submit" className="sr-only">
        Buscar
      </button>
    </Form>
  );
}
