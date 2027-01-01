/**
 * Controle de acesso por rota (executado no proxy.ts). Função pura — coberta por teste.
 *
 * Papéis:
 * - "user"       → pessoa com acesso a bandas (app em /casas, /shows… e APIs /api/*). O papel DENTRO
 *                  de cada banda (administrador × visualizador) é conferido no servidor (lib/session.ts).
 * - "superadmin" → equipe do produto (painel /admin e APIs /api/admin/*).
 * - "contractor" → contratante (busca de bandas em /contratante e APIs /api/contractor/*).
 * Um papel nunca acessa a área do outro. Senha provisória obriga a trocar antes de qualquer coisa.
 */

import { CONTRACTOR_REQUESTS } from "@/lib/features";

export type Role = "user" | "superadmin" | "contractor";

/** Papel gravado no JWT. Tokens antigos ("band" ou sem papel) são de usuário do app. */
export function toRole(raw: unknown): Role {
  return raw === "superadmin" || raw === "contractor" ? raw : "user";
}

/** Página inicial de cada papel (raiz `/` e quem entra na área errada). */
const HOME: Record<Role, string> = {
  user: "/inicio",
  superadmin: "/admin",
  contractor: "/contratante/buscar",
};

export type SessionClaims = { role: Role; mustChangePassword: boolean } | null;

/**
 * O JWT vale por 30 dias; quem decide se a sessão continua é a conta no banco: precisa existir, estar
 * ativa e ter a mesma marca do login (a marca muda a cada troca de senha). `null` dos dois lados =
 * conta que nunca trocou a senha desde que a marca existe.
 */
export function sessionStillValid(
  account: { disabledAt: Date | null; sessionStamp: string | null } | null,
  stamp: string | null | undefined,
): boolean {
  return !!account && !account.disabledAt && account.sessionStamp === (stamp ?? null);
}

export type AccessDecision =
  | { type: "allow" }
  | { type: "redirect"; to: string; withCallback?: boolean }
  | { type: "json"; status: 401 | 403 | 404; error: string };

export const USER_PASSWORD_PAGE = "/conta/senha";
export const USER_PASSWORD_API = "/api/account/password";
export const ADMIN_PASSWORD_PAGE = "/admin/senha";
export const ADMIN_LOGIN_PAGE = "/admin/login";
export const CONTRACTOR_LOGIN_PAGE = "/contratante/entrar";
export const CONTRACTOR_HOME = HOME.contractor;

/**
 * Área do contratante sem sessão. As páginas ficam abertas também para quem já entrou: elas conferem a
 * sessão no banco (como o login do painel).
 */
const PUBLIC_CONTRACTOR = new Set([
  CONTRACTOR_LOGIN_PAGE,
  "/contratante/cadastro",
  "/contratante/confirmar",
  "/contratante/esqueci-senha",
  "/contratante/redefinir-senha",
  "/api/contractor/register",
  "/api/contractor/verify",
  "/api/contractor/password/forgot",
  "/api/contractor/password/reset",
]);

/**
 * Acompanhamento de pedidos do contratante: some enquanto `CONTRACTOR_REQUESTS` estiver desligado. Enviar um
 * pedido (`/api/contractor/requests`, exato) funciona sempre: é o formulário da página da banda.
 */
const CONTRACTOR_REQUEST_PATHS = [
  "/contratante/pedidos",
  "/contratante/agenda",
  "/contratante/contratadas",
  "/contratante/casas",
  "/api/contractor/reviews",
  "/api/contractor/venues",
];
const isContractorRequestPath = (path: string) =>
  path.startsWith("/api/contractor/requests/") ||
  CONTRACTOR_REQUEST_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

/** APIs sem sessão (cada uma tem sua própria proteção: token, rate limit, opt-in…). */
const PUBLIC_API = new Set([
  "/api/register",
  "/api/leads/ingest",
  "/api/password/forgot",
  "/api/password/reset",
  // Cron da Vercel (lembretes diários): protegido por CRON_SECRET na própria rota.
  "/api/cron/notificacoes",
  // Avisos de pagamento do Stripe: protegido pela assinatura do corpo na própria rota.
  "/api/stripe/webhook",
]);

/** Páginas públicas do app (sem sessão). */
function isPublicPage(path: string, isProduction: boolean): boolean {
  return (
    path === "/login" ||
    path === "/cadastro" ||
    path === "/esqueci-senha" ||
    path === "/redefinir-senha" ||
    // Textos legais: abertos a qualquer pessoa, com ou sem sessão.
    path === "/termos" ||
    path === "/privacidade" ||
    // Convite para uma banda: a página decide (entrar, cadastrar ou aceitar).
    path.startsWith("/convite/") ||
    // Avaliação de um show: a página confere a assinatura do link.
    path.startsWith("/avaliar/") ||
    // App instalável (PWA): página sem conexão (mostrada pelo service worker).
    path === "/offline" ||
    // Galeria do design system: só existe em desenvolvimento (a página dá 404 em produção).
    (!isProduction && path === "/design-system")
  );
}

/** Arquivos do app instalável (PWA): o navegador busca sem sessão (antes do login, inclusive). */
const PWA_FILES = new Set(["/manifest.webmanifest", "/sw.js", "/apple-icon.png"]);

/** Superfícies públicas das integrações (página/widget/API pública e script do widget). */
export function isPublicIntegrationPath(path: string): boolean {
  return (
    path.startsWith("/b/") || path.startsWith("/embed/") || path === "/embed.js" || path.startsWith("/api/public/")
  );
}

const forbiddenJson = (error: string): AccessDecision => ({ type: "json", status: 403, error });

export function decideAccess(
  path: string,
  session: SessionClaims,
  { isProduction, contractorRequests = CONTRACTOR_REQUESTS }: { isProduction: boolean; contractorRequests?: boolean },
): AccessDecision {
  if (isPublicIntegrationPath(path)) return { type: "allow" };
  if (PWA_FILES.has(path)) return { type: "allow" };
  if (path.startsWith("/api/auth")) return { type: "allow" };

  const isApi = path.startsWith("/api/");
  const isAdminArea = path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/");

  // ── Painel superadmin ──────────────────────────────────────────────
  if (isAdminArea) {
    // Sempre aberta: quem já está logado é levado ao painel pela própria página, que confere a sessão no
    // banco. Redirecionar aqui, só pelo JWT, faria um vai e volta infinito com a sessão já encerrada.
    if (path === ADMIN_LOGIN_PAGE) return { type: "allow" };
    if (!session) {
      return isApi
        ? { type: "json", status: 401, error: "Não autorizado" }
        : { type: "redirect", to: ADMIN_LOGIN_PAGE, withCallback: true };
    }
    if (session.role !== "superadmin") {
      return isApi ? forbiddenJson("Acesso restrito à equipe.") : { type: "redirect", to: HOME[session.role] };
    }
    if (session.mustChangePassword && path !== ADMIN_PASSWORD_PAGE && path !== "/api/admin/password") {
      return isApi
        ? forbiddenJson("Defina uma nova senha antes de continuar.")
        : { type: "redirect", to: ADMIN_PASSWORD_PAGE };
    }
    return { type: "allow" };
  }

  // ── Área do contratante ────────────────────────────────────────────
  if (path === "/contratante" || path.startsWith("/contratante/") || path.startsWith("/api/contractor/")) {
    if (PUBLIC_CONTRACTOR.has(path)) return { type: "allow" };
    if (!session) {
      return isApi
        ? { type: "json", status: 401, error: "Não autorizado" }
        : { type: "redirect", to: CONTRACTOR_LOGIN_PAGE, withCallback: true };
    }
    if (session.role !== "contractor") {
      return isApi ? forbiddenJson("Esta área é dos contratantes.") : { type: "redirect", to: HOME[session.role] };
    }
    if (!contractorRequests && isContractorRequestPath(path)) {
      return isApi
        ? { type: "json", status: 404, error: "Recurso não disponível." }
        : { type: "redirect", to: HOME.contractor };
    }
    return { type: "allow" };
  }

  // ── APIs do app da banda ───────────────────────────────────────────
  if (isApi) {
    // Envio da avaliação de um show: protegido pela assinatura do link na própria rota.
    if (PUBLIC_API.has(path) || path.startsWith("/api/reviews/")) return { type: "allow" };
    if (!session) return { type: "json", status: 401, error: "Não autorizado" };
    if (session.role !== "user") return forbiddenJson("Esta área é das bandas.");
    if (session.mustChangePassword && path !== USER_PASSWORD_API) {
      return forbiddenJson("Defina uma nova senha antes de continuar.");
    }
    return { type: "allow" };
  }

  // Raiz: não tem página própria (o site do produto fica fora do app); leva direto à plataforma.
  if (path === "/") {
    if (!session) return { type: "redirect", to: "/login" };
    return { type: "redirect", to: HOME[session.role] };
  }

  // ── Páginas do app da banda ────────────────────────────────────────
  if (isPublicPage(path, isProduction)) return { type: "allow" };
  if (!session) return { type: "redirect", to: "/login", withCallback: true };
  if (session.role !== "user") return { type: "redirect", to: HOME[session.role] };
  if (session.mustChangePassword && path !== USER_PASSWORD_PAGE) {
    return { type: "redirect", to: USER_PASSWORD_PAGE };
  }
  return { type: "allow" };
}
