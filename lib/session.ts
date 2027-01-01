import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import type { BandRole } from "@/app/generated/prisma/enums";
import { CONTRACTOR_LOGIN_PAGE, sessionStillValid } from "@/lib/access";
import { pickActiveMembership } from "@/lib/members";
import { canAccess, resolveAccess, type BandModule, type ModuleAccess, type Need } from "@/lib/permissions";
import { planAccess, resolvePlan, type BandPlan } from "@/lib/plans";
import { PLAN_SELECT } from "@/lib/plan-query";
import { prisma } from "@/lib/prisma";
import { todayDateOnly } from "@/lib/shows";

/** `auth()` deduplicado por request (layout + page não decodificam o JWT duas vezes). */
export const getSession = cache(auth);

/** Cookie com a banda escolhida (só uma preferência: a posse é conferida no banco a cada request). */
export const ACTIVE_BAND_COOKIE = "banda_atual";

export const activeBandCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 365 * 24 * 60 * 60,
};

/**
 * Sessão ainda vale? Conferido no banco a cada request (deduplicado), porque o JWT sozinho valeria por
 * até 30 dias: conta desativada no painel e senha trocada em outro lugar cortam o acesso na hora.
 */
const isUserActive = cache(async (id: string, stamp: string | null) =>
  sessionStillValid(await prisma.user.findUnique({ where: { id }, select: { disabledAt: true, sessionStamp: true } }), stamp),
);

const isAdminActive = cache(async (id: string, stamp: string | null) =>
  sessionStillValid(
    await prisma.adminUser.findUnique({ where: { id }, select: { disabledAt: true, sessionStamp: true } }),
    stamp,
  ),
);

const isContractorActive = cache(async (id: string, stamp: string | null) =>
  sessionStillValid(
    await prisma.contractor.findUnique({ where: { id }, select: { disabledAt: true, sessionStamp: true } }),
    stamp,
  ),
);

/** Usuário do app logado e ativo (independe de banda). `null` caso contrário. */
export async function requireUserSession() {
  const session = await getSession();
  const id = session?.user?.id;
  if (!id || session.user.role !== "user") return null;
  if (!(await isUserActive(id, session.user.sessionStamp))) return null;
  return { userId: id, session };
}

/** Para Server Components que só precisam da conta (ex.: /bandas, /conta). */
export async function requireUserId(): Promise<string> {
  const ctx = await requireUserSession();
  if (!ctx) redirect("/login?code=disabled_or_expired");
  return ctx.userId;
}

export type BandMembershipSummary = {
  bandId: string;
  bandName: string;
  role: BandRole;
  /** Perfil de acesso (só visualizador). `null` = papel puro (Administrador / Visualizador). */
  profileName: string | null;
  /** Acesso do papel/perfil JÁ com o plano aplicado (no Grátis, sem Financeiro). */
  access: ModuleAccess;
  /** Acesso só do papel/perfil: serve para explicar que o bloqueio é do plano, não do perfil. */
  memberAccess: ModuleAccess;
  plan: BandPlan;
};

const PROFILE_LEVELS = {
  name: true,
  administrativo: true,
  financeiro: true,
  marketing: true,
  configuracoes: true,
} as const;

/** Bandas a que o usuário tem acesso (convite aceito e banda não desativada). */
export const getMemberships = cache(async (userId: string): Promise<BandMembershipSummary[]> => {
  const rows = await prisma.bandMember.findMany({
    where: { userId, band: { disabledAt: null } },
    orderBy: [{ joinedAt: "asc" }, { createdAt: "asc" }],
    select: {
      bandId: true,
      role: true,
      band: { select: { name: true, ...PLAN_SELECT } },
      profile: { select: PROFILE_LEVELS },
    },
  });
  const today = todayDateOnly();
  return rows.map((r) => {
    const profile = r.role === "ADMIN" ? null : r.profile;
    const memberAccess = resolveAccess({ role: r.role, profile });
    const plan = resolvePlan(r.band, today);
    return {
      bandId: r.bandId,
      bandName: r.band.name,
      role: r.role,
      profileName: profile?.name ?? null,
      access: planAccess(memberAccess, plan),
      memberAccess,
      plan,
    };
  });
});

export type BandContext = {
  userId: string;
  bandId: string;
  bandName: string;
  role: BandRole;
  /** Administrador: edita tudo e é o único que gerencia integrantes, perfis e o link de convite. */
  isAdmin: boolean;
  /** Nível por módulo (perfil + plano). Use `canAccess(ctx.access, módulo, "edit")` para mostrar ações. */
  access: ModuleAccess;
  /** Nível por módulo sem contar o plano (só para telas do plano Pro). */
  memberAccess: ModuleAccess;
  /** Plano da banda hoje (lib/plans.ts). */
  plan: BandPlan;
  /** Nome do perfil de acesso (visualizador com perfil). */
  profileName: string | null;
  session: Session;
};

/**
 * Banda ativa da sessão: a do cookie, se o usuário ainda for integrante; senão a primeira.
 * `{ reason }` quando não há sessão válida ou o usuário não tem nenhuma banda.
 */
export const getBandContext = cache(async (): Promise<BandContext | { reason: "no-session" | "no-band" }> => {
  const user = await requireUserSession();
  if (!user) return { reason: "no-session" };
  const preferred = (await cookies()).get(ACTIVE_BAND_COOKIE)?.value;
  const active = pickActiveMembership(await getMemberships(user.userId), preferred);
  if (!active) return { reason: "no-band" };
  return {
    userId: user.userId,
    bandId: active.bandId,
    bandName: active.bandName,
    role: active.role,
    isAdmin: active.role === "ADMIN",
    access: active.access,
    memberAccess: active.memberAccess,
    plan: active.plan,
    profileName: active.profileName,
    session: user.session,
  };
});

/** Para route handlers da banda: `null` quando não autenticado, sem banda ou conta desativada. */
export async function requireBandSession(): Promise<BandContext | null> {
  const ctx = await getBandContext();
  return "reason" in ctx ? null : ctx;
}

/** Para Server Components do app da banda: redireciona para /login (sem sessão) ou /bandas (sem banda). */
export async function requireBandContext(): Promise<BandContext> {
  const ctx = await getBandContext();
  if ("reason" in ctx) redirect(ctx.reason === "no-band" ? "/bandas" : "/login?code=disabled_or_expired");
  return ctx;
}

export async function requireBandId(module?: BandModule): Promise<string> {
  return (module ? await requireBandModule(module) : await requireBandContext()).bandId;
}

/**
 * Páginas de um módulo: sem acesso ao módulo → Início. `need: "edit"` (páginas de criar/editar):
 * quem só visualiza volta para `fallback` (a listagem/detalhe). A API também recusa (withBand);
 * isto só evita mostrar uma tela que a pessoa não pode usar.
 */
export async function requireBandModule(
  module: BandModule,
  need: Need = "view",
  fallback = "/inicio",
): Promise<BandContext> {
  const ctx = await requireBandContext();
  // O perfil permite e o plano não (Financeiro no Grátis): a tela de planos explica.
  if (!canAccess(ctx.access, module)) redirect(canAccess(ctx.memberAccess, module) ? "/banda/plano" : "/inicio");
  if (need === "edit" && !canAccess(ctx.access, module, "edit")) redirect(fallback);
  return ctx;
}

/** Páginas só de administradores (gerenciar perfis): os demais voltam para `fallback`. */
export async function requireBandAdmin(fallback = "/inicio"): Promise<BandContext> {
  const ctx = await requireBandContext();
  if (!ctx.isAdmin) redirect(fallback);
  return ctx;
}

/** Para route handlers do painel: `null` quando não é superadmin ativo. */
export async function requireAdminSession() {
  const session = await getSession();
  const id = session?.user?.id;
  if (!id || session.user.role !== "superadmin") return null;
  if (!(await isAdminActive(id, session.user.sessionStamp))) return null;
  return { adminId: id, session };
}

/** Para Server Components do painel: redireciona para /admin/login quando não autorizado. */
export async function requireAdminId(): Promise<string> {
  const ctx = await requireAdminSession();
  if (!ctx) redirect("/admin/login");
  return ctx.adminId;
}

/** Para route handlers do contratante: `null` quando não é contratante ativo. */
export async function requireContractorSession() {
  const session = await getSession();
  const id = session?.user?.id;
  if (!id || session.user.role !== "contractor") return null;
  if (!(await isContractorActive(id, session.user.sessionStamp))) return null;
  return { contractorId: id, session };
}

/** Para Server Components do contratante: redireciona para o login dele quando não autorizado. */
export async function requireContractorId(): Promise<string> {
  const ctx = await requireContractorSession();
  if (!ctx) redirect(`${CONTRACTOR_LOGIN_PAGE}?code=disabled_or_expired`);
  return ctx.contractorId;
}
