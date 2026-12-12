import type { CacheShareType, PixKeyType } from "@/app/generated/prisma/enums";
import { percentOverflowError, percentTotalBps, type LineupShare } from "./lineup";
import { canAccess, type ModuleAccess } from "./permissions";
import { prisma } from "./prisma";

/** Campos da formação para listas e para a divisão do cachê. */
export const LINEUP_SELECT = {
  id: true,
  name: true,
  instrument: true,
  memberId: true,
  cacheShareType: true,
  cachePercentBps: true,
  cacheFixedCents: true,
  pixKeyType: true,
  pixKey: true,
  createdAt: true,
  member: { select: { email: true, userId: true } },
} as const;

/** Formação da banda (ordem de cadastro). */
export function listLineup(bandId: string) {
  return prisma.lineupMember.findMany({ where: { bandId }, orderBy: { createdAt: "asc" }, select: LINEUP_SELECT });
}

type LineupInput = {
  name: string;
  instrument: string | null;
  memberId: string | null;
  share?: { cacheShareType: CacheShareType | null; cachePercentBps: number | null; cacheFixedCents: number | null };
  pix?: { pixKeyType: PixKeyType | null; pixKey: string | null };
};

type LineupData = Omit<LineupInput, "share" | "pix"> &
  Partial<LineupShare> &
  Partial<{ pixKeyType: PixKeyType | null; pixKey: string | null }>;

/**
 * Confere o que vai ser gravado (POST/PATCH): usuário vinculado é da banda; a parte do cachê e a chave
 * Pix só mudam com Financeiro = Editar (senão ficam como estão); porcentagens da formação ≤ 100%.
 */
export async function prepareLineupData(
  bandId: string,
  access: ModuleAccess,
  input: LineupInput,
  editingId?: string,
): Promise<{ ok: true; data: LineupData } | { ok: false; status: number; error: string }> {
  const { share, pix, ...data } = input;
  if (data.memberId) {
    const member = await prisma.bandMember.findFirst({ where: { id: data.memberId, bandId }, select: { id: true } });
    if (!member)
      return { ok: false, status: 400, error: "Usuário não encontrado. Atualize a página e escolha de novo." };
  }
  if (!canAccess(access, "financeiro", "edit")) return { ok: true, data };
  if (!share) return { ok: true, data: { ...data, ...pix } };

  if (share.cacheShareType === "PERCENT") {
    const lineup = await prisma.lineupMember.findMany({
      where: { bandId },
      select: { id: true, cacheShareType: true, cachePercentBps: true, cacheFixedCents: true },
    });
    const error = percentOverflowError(percentTotalBps(lineup, { id: editingId, bps: share.cachePercentBps ?? 0 }));
    if (error) return { ok: false, status: 409, error };
  }
  return { ok: true, data: { ...data, ...share, ...pix } };
}

export const LINEUP_MEMBER_TAKEN = "Este usuário já está ligado a outro integrante.";

/** Usuários da banda que podem ser ligados a um integrante (sem outro integrante ligado, menos o atual). */
export async function lineupUserOptions(bandId: string, currentLineupId?: string) {
  const members = await prisma.bandMember.findMany({
    where: {
      bandId,
      OR: [{ lineupMember: null }, ...(currentLineupId ? [{ lineupMember: { id: currentLineupId } }] : [])],
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, user: { select: { name: true } } },
  });
  return members.map((m) => ({ id: m.id, name: m.user?.name ?? m.name, email: m.email }));
}

/** Nível da parte do cachê na tela: editar (Financeiro = Editar), ver (Financeiro = Visualizar) ou nada. */
export function lineupShareAccess(access: ModuleAccess): "edit" | "view" | "none" {
  if (canAccess(access, "financeiro", "edit")) return "edit";
  return canAccess(access, "financeiro") ? "view" : "none";
}
