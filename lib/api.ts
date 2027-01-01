import { NextResponse } from "next/server";
import { z } from "zod";
import type { BandRole } from "@/app/generated/prisma/enums";
import { canAccess, MODULE_LABELS, type BandModule, type ModuleAccess, type Need } from "@/lib/permissions";
import { proOnlyMessage, type BandPlan } from "@/lib/plans";
import {
  requireAdminSession,
  requireBandSession,
  requireContractorSession,
  requireUserSession,
} from "@/lib/session";

/** Resposta de erro padrão da API: `{ error }` em pt-BR (+ `details` opcional). */
export function jsonError(
  status: number,
  error: string,
  init?: { details?: unknown; headers?: HeadersInit },
) {
  return NextResponse.json(
    init?.details === undefined ? { error } : { error, details: init.details },
    { status, headers: init?.headers },
  );
}

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

/** Lê o JSON do corpo e valida com o schema. Em falha devolve a resposta 400 pronta. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
  options?: { normalize?: (input: unknown) => unknown; headers?: HeadersInit },
): Promise<ParseResult<z.output<S>>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false, response: jsonError(400, "JSON inválido", { headers: options?.headers }) };
  }
  const parsed = schema.safeParse(options?.normalize ? options.normalize(body) : body);
  if (!parsed.success) {
    return { ok: false, response: zodError(parsed.error, options?.headers) };
  }
  return { ok: true, data: parsed.data };
}

export function zodError(error: z.ZodError, headers?: HeadersInit) {
  return jsonError(400, "Dados inválidos", { details: z.flattenError(error), headers });
}

type BandContext<P> = {
  bandId: string;
  userId: string;
  role: BandRole;
  /** Acesso por módulo (perfil): para regras dentro da rota, ex.: só quem edita o Financeiro muda o cachê. */
  access: ModuleAccess;
  /** Plano da banda: limites do Grátis (lib/plans.ts). */
  plan: BandPlan;
  params: P;
};

/**
 * Quem passa na rota: `"<módulo>"` = editar o módulo, `"<módulo>:view"` = basta visualizar,
 * `"admin"` = só administradores da banda. (String curta: mantém o handler no formato de sempre.)
 */
export type BandRouteAccess = BandModule | `${BandModule}:view` | "admin";

function parseRouteAccess(access: Exclude<BandRouteAccess, "admin">): { module: BandModule; need: Need } {
  const [bandModule, need] = access.split(":") as [BandModule, "view" | undefined];
  return { module: bandModule, need: need ?? "edit" };
}

/**
 * Envolve um route handler da banda ativa: resolve a sessão (401 se ausente/sem banda) e os `params`.
 * O acesso é OBRIGATÓRIO (perfis de acesso — lib/permissions.ts): `"administrativo"` exige editar o
 * módulo, `"administrativo:view"` basta visualizar, `"admin"` = só administradores (integrantes, perfis).
 * `options.pro` = recurso que só existe no plano Pro ("O Fluxo de contatos"): no Grátis responde 403.
 * O módulo Financeiro inteiro já é do Pro, sem precisar da opção.
 * Uso: `export const PATCH = withBand(async (request, { bandId, params }) => { ... }, "administrativo")`.
 */
export function withBand<P = Record<string, never>>(
  handler: (request: Request, ctx: BandContext<P>) => Promise<Response>,
  access: BandRouteAccess,
  options?: { pro?: string },
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    const session = await requireBandSession();
    if (!session) return jsonError(401, "Não autorizado");
    if (access === "admin") {
      if (!session.isAdmin) return jsonError(403, "Apenas administradores da banda podem fazer isso.");
    } else {
      const { module: bandModule, need } = parseRouteAccess(access);
      if (!canAccess(session.access, bandModule, need)) {
        const label = MODULE_LABELS[bandModule];
        // O perfil permite: quem barrou foi o plano.
        if (canAccess(session.memberAccess, bandModule, need)) return jsonError(403, proOnlyMessage(`O ${label}`));
        return jsonError(
          403,
          need === "edit"
            ? `Seu acesso não permite alterar o módulo ${label}.`
            : `Seu acesso não inclui o módulo ${label}.`,
        );
      }
    }
    if (options?.pro && !session.plan.isPro) return jsonError(403, proOnlyMessage(options.pro));
    const params = context?.params ? await context.params : ({} as P);
    return handler(request, {
      bandId: session.bandId,
      userId: session.userId,
      role: session.role,
      access: session.access,
      plan: session.plan,
      params,
    });
  };
}

type UserContext<P> = { userId: string; params: P };

/** Rotas da CONTA (independem da banda ativa): perfil, senha, criar/trocar banda, aceitar convite. */
export function withUser<P = Record<string, never>>(
  handler: (request: Request, ctx: UserContext<P>) => Promise<Response>,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    const session = await requireUserSession();
    if (!session) return jsonError(401, "Não autorizado");
    const params = context?.params ? await context.params : ({} as P);
    return handler(request, { userId: session.userId, params });
  };
}

type AdminContext<P> = { adminId: string; params: P };

/** Como `withBand`, para rotas do painel (`/api/admin/*`): exige superadmin ativo (403 caso contrário). */
export function withAdmin<P = Record<string, never>>(
  handler: (request: Request, ctx: AdminContext<P>) => Promise<Response>,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    const session = await requireAdminSession();
    if (!session) return jsonError(403, "Acesso restrito à equipe.");
    const params = context?.params ? await context.params : ({} as P);
    return handler(request, { adminId: session.adminId, params });
  };
}

type ContractorContext<P> = { contractorId: string; params: P };

/** Como `withUser`, para rotas do contratante (`/api/contractor/*`). Toda query filtra por `contractorId`. */
export function withContractor<P = Record<string, never>>(
  handler: (request: Request, ctx: ContractorContext<P>) => Promise<Response>,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    const session = await requireContractorSession();
    if (!session) return jsonError(401, "Não autorizado");
    const params = context?.params ? await context.params : ({} as P);
    return handler(request, { contractorId: session.contractorId, params });
  };
}

/** Resposta 429 padrão. */
export function tooManyRequests(retryAfterSeconds: number, message = "Muitas tentativas. Tente novamente mais tarde.") {
  return jsonError(429, message, { headers: { "Retry-After": String(retryAfterSeconds) } });
}

/** Violação de unique constraint do Prisma (P2002), ex.: email já cadastrado. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
