import { describe, expect, it } from "vitest";
import { decideAccess, sessionStillValid, type SessionClaims } from "./access";

const band: SessionClaims = { role: "user", mustChangePassword: false };
const bandTemp: SessionClaims = { role: "user", mustChangePassword: true };
const admin: SessionClaims = { role: "superadmin", mustChangePassword: false };
const adminTemp: SessionClaims = { role: "superadmin", mustChangePassword: true };
const opts = { isProduction: true };
const decide = (path: string, s: SessionClaims) => decideAccess(path, s, opts);

describe("áreas públicas", () => {
  it.each(["/login", "/cadastro", "/b/banda", "/embed/banda/shows", "/embed.js", "/api/public/v1/bands/x/shows", "/api/auth/session", "/api/register", "/api/leads/ingest", "/esqueci-senha", "/redefinir-senha", "/convite/abc", "/offline", "/manifest.webmanifest", "/sw.js", "/api/password/forgot", "/api/password/reset", "/api/cron/notificacoes", "/api/stripe/webhook", "/admin/login"])(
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
