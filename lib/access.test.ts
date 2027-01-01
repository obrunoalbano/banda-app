import { describe, expect, it } from "vitest";
import { decideAccess, sessionStillValid, toRole, type SessionClaims } from "./access";

const band: SessionClaims = { role: "user", mustChangePassword: false };
const bandTemp: SessionClaims = { role: "user", mustChangePassword: true };
const admin: SessionClaims = { role: "superadmin", mustChangePassword: false };
const adminTemp: SessionClaims = { role: "superadmin", mustChangePassword: true };
const contractor: SessionClaims = { role: "contractor", mustChangePassword: false };
const opts = { isProduction: true };
const decide = (path: string, s: SessionClaims) => decideAccess(path, s, opts);

describe("áreas públicas", () => {
  it.each(["/login", "/cadastro", "/b/banda", "/embed/banda/shows", "/embed.js", "/api/public/v1/bands/x/shows", "/api/auth/session", "/api/register", "/api/leads/ingest", "/esqueci-senha", "/redefinir-senha", "/convite/abc", "/termos", "/privacidade", "/offline", "/manifest.webmanifest", "/sw.js", "/api/password/forgot", "/api/password/reset", "/api/cron/notificacoes", "/api/stripe/webhook", "/admin/login"])(
    "%s sem sessão → allow",
    (path) => expect(decide(path, null)).toEqual({ type: "allow" }),
  );
  it("design-system só fora de produção", () => {
    expect(decideAccess("/design-system", null, { isProduction: false })).toEqual({ type: "allow" });
    expect(decide("/design-system", null)).toMatchObject({ type: "redirect", to: "/login" });
  });
});

describe("raiz", () => {
  it("leva direto à plataforma, conforme a sessão", () => {
    expect(decide("/", null)).toEqual({ type: "redirect", to: "/login" });
    expect(decide("/", band)).toEqual({ type: "redirect", to: "/inicio" });
    expect(decide("/", admin)).toEqual({ type: "redirect", to: "/admin" });
  });
});

describe("app da banda", () => {
  it("sem sessão: página → /login, API → 401", () => {
    expect(decide("/casas", null)).toEqual({ type: "redirect", to: "/login", withCallback: true });
    expect(decide("/api/shows", null)).toMatchObject({ type: "json", status: 401 });
  });
  it("usuário acessa", () => {
    expect(decide("/casas", band)).toEqual({ type: "allow" });
    expect(decide("/api/shows", band)).toEqual({ type: "allow" });
  });
  it("superadmin não entra no app da banda", () => {
    expect(decide("/casas", admin)).toEqual({ type: "redirect", to: "/admin" });
    expect(decide("/api/shows", admin)).toMatchObject({ type: "json", status: 403 });
  });
  it("senha provisória: só a troca de senha é liberada", () => {
    expect(decide("/casas", bandTemp)).toEqual({ type: "redirect", to: "/conta/senha" });
    expect(decide("/conta/senha", bandTemp)).toEqual({ type: "allow" });
    expect(decide("/api/shows", bandTemp)).toMatchObject({ type: "json", status: 403 });
    expect(decide("/api/account/password", bandTemp)).toEqual({ type: "allow" });
  });
});

describe("painel superadmin", () => {
  it("sem sessão: página → /admin/login, API → 401", () => {
    expect(decide("/admin/palcos", null)).toEqual({ type: "redirect", to: "/admin/login", withCallback: true });
    expect(decide("/api/admin/stages", null)).toMatchObject({ type: "json", status: 401 });
  });
  it("banda não entra no painel", () => {
    expect(decide("/admin/palcos", band)).toEqual({ type: "redirect", to: "/inicio" });
    expect(decide("/api/admin/stages", band)).toMatchObject({ type: "json", status: 403 });
  });
  it("superadmin acessa; o login fica aberto (a página confere a sessão no banco)", () => {
    expect(decide("/admin/palcos", admin)).toEqual({ type: "allow" });
    expect(decide("/api/admin/bands", admin)).toEqual({ type: "allow" });
    expect(decide("/admin/login", admin)).toEqual({ type: "allow" });
  });
  it("senha provisória do admin", () => {
    expect(decide("/admin/palcos", adminTemp)).toEqual({ type: "redirect", to: "/admin/senha" });
    expect(decide("/admin/senha", adminTemp)).toEqual({ type: "allow" });
    expect(decide("/api/admin/password", adminTemp)).toEqual({ type: "allow" });
    expect(decide("/api/admin/stages", adminTemp)).toMatchObject({ type: "json", status: 403 });
  });
  it("caminho parecido não vaza para o painel", () => {
    expect(decide("/administrativo", band)).toEqual({ type: "allow" });
  });
});

describe("área do contratante", () => {
  it.each(["/contratante/entrar", "/contratante/cadastro", "/contratante/confirmar", "/contratante/esqueci-senha", "/contratante/redefinir-senha", "/api/contractor/register", "/api/contractor/verify", "/api/contractor/password/forgot", "/api/contractor/password/reset"])(
    "%s sem sessão → allow",
    (path) => expect(decide(path, null)).toEqual({ type: "allow" }),
  );
  it("sem sessão: página → login do contratante, API → 401", () => {
    expect(decide("/contratante/buscar", null)).toEqual({
      type: "redirect",
      to: "/contratante/entrar",
      withCallback: true,
    });
    expect(decide("/contratante/bandas/x/logo", null)).toMatchObject({ type: "redirect" });
    expect(decide("/api/contractor/requests", null)).toMatchObject({ type: "json", status: 401 });
  });
  it("contratante acessa a própria área", () => {
    expect(decide("/", contractor)).toEqual({ type: "redirect", to: "/contratante/buscar" });
    expect(decide("/contratante/bandas/x", contractor)).toEqual({ type: "allow" });
  });
  it("fluxo de pedidos: some quando desligado e volta quando ligado", () => {
    const at = (path: string, contractorRequests: boolean) =>
      decideAccess(path, contractor, { isProduction: true, contractorRequests });
    for (const path of ["/contratante/pedidos", "/contratante/agenda", "/contratante/contratadas", "/contratante/casas/nova"]) {
      expect(at(path, false)).toEqual({ type: "redirect", to: "/contratante/buscar" });
      expect(at(path, true)).toEqual({ type: "allow" });
    }
    for (const path of ["/api/contractor/requests/x/hire", "/api/contractor/reviews", "/api/contractor/venues/x"]) {
      expect(at(path, false)).toMatchObject({ type: "json", status: 404 });
      expect(at(path, true)).toEqual({ type: "allow" });
    }
    // Pedir contato continua: é o formulário da página da banda.
    expect(at("/api/contractor/requests", false)).toEqual({ type: "allow" });
  });
  it("link de avaliação do show abre sem sessão e com qualquer papel", () => {
    for (const session of [null, band, contractor, admin]) {
      expect(decide("/avaliar/abc.def", session)).toEqual({ type: "allow" });
      expect(decide("/api/reviews/abc.def", session)).toEqual({ type: "allow" });
    }
  });
  it("contratante não entra no app da banda nem no painel", () => {
    for (const path of ["/casas", "/contatos", "/financeiro", "/admin/palcos"]) {
      expect(decide(path, contractor)).toEqual({ type: "redirect", to: "/contratante/buscar" });
    }
    for (const path of ["/api/shows", "/api/leads/x", "/api/band", "/api/admin/stages"]) {
      expect(decide(path, contractor)).toMatchObject({ type: "json", status: 403 });
    }
  });
  it("banda e equipe não entram na área do contratante", () => {
    expect(decide("/contratante/buscar", band)).toEqual({ type: "redirect", to: "/inicio" });
    expect(decide("/contratante/buscar", admin)).toEqual({ type: "redirect", to: "/admin" });
    expect(decide("/api/contractor/requests", band)).toMatchObject({ type: "json", status: 403 });
  });
  it("papel do token: desconhecido ou antigo = usuário do app", () => {
    expect([toRole("contractor"), toRole("superadmin"), toRole("band"), toRole(undefined)]).toEqual([
      "contractor",
      "superadmin",
      "user",
      "user",
    ]);
  });
});

describe("sessionStillValid", () => {
  const account = { disabledAt: null, sessionStamp: "nova" };
  it("vale com a mesma marca do login", () => {
    expect(sessionStillValid(account, "nova")).toBe(true);
  });
  it("senha trocada encerra a sessão antiga, com ou sem marca", () => {
    expect(sessionStillValid(account, "antiga")).toBe(false);
    expect(sessionStillValid(account, null)).toBe(false);
    expect(sessionStillValid(account, undefined)).toBe(false);
  });
  it("conta que nunca trocou a senha continua conectada", () => {
    expect(sessionStillValid({ disabledAt: null, sessionStamp: null }, undefined)).toBe(true);
    expect(sessionStillValid({ disabledAt: null, sessionStamp: null }, "inventada")).toBe(false);
  });
  it("conta desativada ou apagada não vale", () => {
    expect(sessionStillValid({ ...account, disabledAt: new Date() }, "nova")).toBe(false);
    expect(sessionStillValid(null, "nova")).toBe(false);
  });
});
