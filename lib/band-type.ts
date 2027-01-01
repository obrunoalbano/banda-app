import type { BandType } from "@/app/generated/prisma/enums";

/** Tipos da banda (Dados da banda e, se a banda quiser, na capa do EPK). Seguro para componentes client. */
export const BAND_TYPE_LABELS: Record<BandType, string> = {
  INSTRUMENTAL: "Instrumental",
  COVER: "Cover",
  AUTORAL: "Autoral",
};

const ORDER = Object.keys(BAND_TYPE_LABELS) as BandType[];

export const BAND_TYPE_OPTIONS = ORDER.map((value) => ({ value, label: BAND_TYPE_LABELS[value] }));

/** Sem repetição e sempre na mesma ordem, seja qual for a ordem em que foram marcados. */
export function sortBandTypes(types: readonly BandType[]): BandType[] {
  return ORDER.filter((t) => types.includes(t));
}

const listFormat = new Intl.ListFormat("pt-BR", { type: "conjunction" });

/** "Banda instrumental e autoral"; `null` = tipo não informado. */
export function bandTypesText(types: readonly BandType[]): string | null {
  if (types.length === 0) return null;
  return `Banda ${listFormat.format(sortBandTypes(types).map((t) => BAND_TYPE_LABELS[t].toLowerCase()))}`;
}
