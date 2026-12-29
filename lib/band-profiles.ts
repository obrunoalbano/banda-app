import type { Prisma } from "@/app/generated/prisma/client";
import type { BandRole } from "@/app/generated/prisma/enums";
import type { BandModule } from "./permissions";
import { proOnlyMessage, type BandPlan } from "./plans";
import { prisma } from "./prisma";

/**
 * Perfis de acesso da banda (servidor). Regras puras em lib/permissions.ts.
 * Perfil só vale para VISUALIZADOR: administrador já edita tudo (perfil é descartado).
 */

export const PROFILE_LEVEL_SELECT = {
  administrativo: true,
  financeiro: true,
  marketing: true,
  configuracoes: true,
} as const;

/** Perfis da banda para os selects de acesso (ordem alfabética). */
export function listBandProfiles(bandId: string) {
  return prisma.bandProfile.findMany({ where: { bandId }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}

/**
 * Papel + perfil a gravar. `null` quando o perfil não pertence à banda (a rota responde 400).
 * Administrador nunca guarda perfil.
 */
export async function resolveMemberAccess(
  bandId: string,
  role: BandRole,
  profileId: string | null | undefined,
): Promise<{ role: BandRole; profileId: string | null } | null> {
  if (role === "ADMIN" || !profileId) return { role, profileId: null };
  const profile = await prisma.bandProfile.findFirst({ where: { id: profileId, bandId }, select: { id: true } });
  return profile ? { role, profileId: profile.id } : null;
}

/**
 * No Grátis, ninguém recebe um perfil novo; quem já tem continua com ele (tirar o perfil daria MAIS
 * acesso à pessoa). Mensagem de bloqueio ou `null`.
 */
export function profilePlanBlock(
  plan: Pick<BandPlan, "isPro">,
  nextProfileId: string | null | undefined,
  currentProfileId: string | null = null,
): string | null {
  if (plan.isPro || !nextProfileId || nextProfileId === currentProfileId) return null;
  return proOnlyMessage("Dar um perfil de acesso");
}

export const PROFILE_NAME_TAKEN = "Já existe um perfil com este nome.";

export const PROFILE_NOT_FOUND = "Perfil de acesso não encontrado. Atualize a página e escolha de novo.";

/**
 * Integrantes que VEEM um módulo (mesma regra de `resolveAccess`): administradores, visualizadores sem
 * perfil e perfis com o módulo marcado. Ex.: lista de presença e email de ensaio = "administrativo".
 */
export function moduleViewersWhere(bandModule: BandModule): Prisma.BandMemberWhereInput {
  return { OR: [{ role: "ADMIN" }, { profileId: null }, { profile: { [bandModule]: { not: null } } }] };
}
