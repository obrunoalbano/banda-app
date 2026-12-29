/**
 * Controle de acesso por rota (executado no proxy.ts). Função pura — coberta por teste.
 *
 * Papéis:
 * - "user"       → pessoa com acesso a bandas (app em /casas, /shows… e APIs /api/*). O papel DENTRO
 *                  de cada banda (administrador × visualizador) é conferido no servidor (lib/session.ts).
 * - "superadmin" → equipe do produto (painel /admin e APIs /api/admin/*).
 * Um papel nunca acessa a área do outro. Senha provisória obriga a trocar antes de qualquer coisa.
 */

export type Role = "user" | "superadmin";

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
  | { type: "json"; status: 401 | 403; error: string };

export const USER_PASSWORD_PAGE = "/conta/senha";
export const USER_PASSWORD_API = "/api/account/password";
export const ADMIN_PASSWORD_PAGE = "/admin/senha";
export const ADMIN_LOGIN_PAGE = "/admin/login";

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
    // Convite para uma banda: a página decide (entrar, cadastrar ou aceitar).
    path.startsWith("/convite/") ||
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
  { isProduction }: { isProduction: boolean },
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
      return isApi ? forbiddenJson("Acesso restrito à equipe.") : { type: "redirect", to: "/inicio" };
    }
    if (session.mustChangePassword && path !== ADMIN_PASSWORD_PAGE && path !== "/api/admin/password") {
      return isApi
        ? forbiddenJson("Defina uma nova senha antes de continuar.")
        : { type: "redirect", to: ADMIN_PASSWORD_PAGE };
    }
    return { type: "allow" };
  }

  // ── APIs do app da banda ───────────────────────────────────────────
  if (isApi) {
    if (PUBLIC_API.has(path)) return { type: "allow" };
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
    return { type: "redirect", to: session.role === "superadmin" ? "/admin" : "/inicio" };
  }

  // ── Páginas do app da banda ────────────────────────────────────────
  if (isPublicPage(path, isProduction)) return { type: "allow" };
  if (!session) return { type: "redirect", to: "/login", withCallback: true };
  if (session.role === "superadmin") return { type: "redirect", to: "/admin" };
  if (session.mustChangePassword && path !== USER_PASSWORD_PAGE) {
    return { type: "redirect", to: USER_PASSWORD_PAGE };
  }
  return { type: "allow" };
}
