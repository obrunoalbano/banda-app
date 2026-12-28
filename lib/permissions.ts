import type { AccessLevel, BandRole } from "@/app/generated/prisma/enums";

/**
 * Permissões por módulo (perfis de acesso). Funções puras, seguras para client — com teste.
 *
 * - Administrador: edita todos os módulos e é o ÚNICO que gerencia integrantes, perfis e o link de convite.
 * - Visualizador sem perfil: vê todos os módulos, não edita nada.
 * - Com perfil (role VIEWER + profileId): o nível de cada módulo vem do perfil (vazio = sem acesso).
 * Ver docs/admin.md §8.
 */

export const BAND_MODULES = ["administrativo", "financeiro", "marketing", "configuracoes"] as const;
export type BandModule = (typeof BAND_MODULES)[number];

export const MODULE_LABELS: Record<BandModule, string> = {
  administrativo: "Administrativo",
  financeiro: "Financeiro",
  marketing: "Marketing",
  configuracoes: "Configurações",
};

/** O que cada módulo cobre (texto de ajuda na tela de perfis). */
export const MODULE_DESCRIPTIONS: Record<BandModule, string> = {
  administrativo: "Casas de show, shows (inclusive cachê), ensaios e repertórios.",
  financeiro: "Visão geral, lançamentos e exportação.",
  marketing: "Contatos, fluxo de contatos, Explorar Palcos e EPK.",
  configuracoes: "Dados, logo e integrantes da banda, usuários (só consulta) e Integrações.",
};

export const ACCESS_LEVEL_LABELS: Record<AccessLevel, string> = {
  VIEW: "Visualizar",
  EDIT: "Editar",
};

/** Nível por módulo; `null` = sem acesso. */
export type ModuleAccess = Record<BandModule, AccessLevel | null>;

export type ProfileLevels = Record<BandModule, AccessLevel | null>;

export type MemberAccessInput = { role: BandRole; profile: ProfileLevels | null };

const all = (level: AccessLevel): ModuleAccess => ({
  administrativo: level,
  financeiro: level,
  marketing: level,
  configuracoes: level,
});

export function resolveAccess({ role, profile }: MemberAccessInput): ModuleAccess {
  if (role === "ADMIN") return all("EDIT");
  if (!profile) return all("VIEW");
  return {
    administrativo: profile.administrativo,
    financeiro: profile.financeiro,
    marketing: profile.marketing,
    configuracoes: profile.configuracoes,
  };
}

export type Need = "view" | "edit";

export function canAccess(access: ModuleAccess, module: BandModule, need: Need = "view"): boolean {
  const level = access[module];
  return need === "edit" ? level === "EDIT" : level !== null;
}

export function hasAnyModule(access: ModuleAccess): boolean {
  return BAND_MODULES.some((m) => access[m] !== null);
}

/** Módulo dono de uma URL do app da banda (menu, abas do celular). `null` = de todos (Início, conta…). */
export function moduleForPath(path: string): BandModule | null {
  const first = `/${path.split("/")[1] ?? ""}`;
  switch (first) {
    case "/casas":
    case "/shows":
    case "/ensaios":
    case "/repertorios":
      return "administrativo";
    case "/financeiro":
      return "financeiro";
    case "/contatos":
    case "/fluxo":
    case "/explorar":
    case "/epk":
    case "/abordagem":
      return "marketing";
    case "/integracoes":
    case "/banda":
      return "configuracoes";
    default:
      return null;
  }
}

/** Resumo do perfil: "Administrativo: editar · Financeiro: visualizar" (ou "Sem acesso a nenhum módulo"). */
export function profileSummary(levels: ProfileLevels): string {
  const parts = BAND_MODULES.filter((m) => levels[m]).map(
    (m) => `${MODULE_LABELS[m]}: ${ACCESS_LEVEL_LABELS[levels[m]!].toLowerCase()}`,
  );
  return parts.length ? parts.join(" · ") : "Sem acesso a nenhum módulo";
}

/** Perfil em uso não pode ser removido (integrantes ou link de convite). Mensagem de bloqueio ou `null`. */
export function profileDeleteBlock(members: number, inviteLinks: number): string | null {
  if (members > 0) {
    return `${members} ${members === 1 ? "usuário usa" : "usuários usam"} este perfil. Troque o acesso ${members === 1 ? "dele" : "deles"} antes de remover.`;
  }
  if (inviteLinks > 0) return "O link de convite da banda usa este perfil. Troque o acesso do link antes de remover.";
  return null;
}

/* ── Escolha do acesso nos formulários (select único: papel ou perfil) ── */

/** Valor do select "Acesso": "ADMIN", "VIEWER" ou "perfil:<id>". */
export type AccessChoice = string;

export function accessChoiceValue(role: BandRole, profileId: string | null): AccessChoice {
  return role === "ADMIN" ? "ADMIN" : profileId ? `perfil:${profileId}` : "VIEWER";
}

export function parseAccessChoice(value: AccessChoice): { role: BandRole; profileId: string | null } {
  if (value === "ADMIN") return { role: "ADMIN", profileId: null };
  if (value.startsWith("perfil:") && value.length > 7) return { role: "VIEWER", profileId: value.slice(7) };
  return { role: "VIEWER", profileId: null };
}
