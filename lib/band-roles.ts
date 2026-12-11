import type { BandRole } from "@/app/generated/prisma/enums";
import type { Tone } from "@/components/ui/styles";

/** Papéis do integrante na banda (labels e tons). Seguro para componentes client. */

export const BAND_ROLE_LABELS: Record<BandRole, string> = {
  ADMIN: "Administrador",
  VIEWER: "Integrante (visualizador)",
};

export const BAND_ROLE_SHORT: Record<BandRole, string> = {
  ADMIN: "Administrador",
  VIEWER: "Visualizador",
};

export const BAND_ROLE_TONES: Record<BandRole, Tone> = {
  ADMIN: "info",
  VIEWER: "neutral",
};

export const BAND_ROLE_OPTIONS = (Object.keys(BAND_ROLE_LABELS) as BandRole[]).map((value) => ({
  value,
  label: BAND_ROLE_LABELS[value],
}));

/**
 * Opções do select "Acesso" (integrante e link de convite): papéis fixos + perfis da banda.
 * Valor: "ADMIN" | "VIEWER" | "perfil:<id>" (`parseAccessChoice` em lib/permissions.ts).
 */
export function accessOptions(profiles: { id: string; name: string }[]) {
  return [
    { value: "ADMIN", label: "Administrador" },
    { value: "VIEWER", label: "Visualizador (vê tudo)" },
    ...profiles.map((p) => ({ value: `perfil:${p.id}`, label: `Perfil: ${p.name}` })),
  ];
}

/** Nome do acesso para exibir: perfil (se houver) ou papel. */
export function accessLabel(role: BandRole, profileName: string | null | undefined): string {
  return role === "VIEWER" && profileName ? profileName : BAND_ROLE_SHORT[role];
}
