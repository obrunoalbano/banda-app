import { describe, expect, it } from "vitest";
import {
  accessChoiceValue,
  canAccess,
  hasAnyModule,
  moduleForPath,
  parseAccessChoice,
  profileDeleteBlock,
  profileSummary,
  resolveAccess,
} from "./permissions";

const none = { administrativo: null, financeiro: null, marketing: null, configuracoes: null };

describe("resolveAccess", () => {
  it("administrador edita tudo, mesmo com perfil", () => {
    const access = resolveAccess({ role: "ADMIN", profile: { ...none } });
    expect(canAccess(access, "financeiro", "edit")).toBe(true);
    expect(canAccess(access, "configuracoes", "edit")).toBe(true);
  });

  it("visualizador sem perfil vê tudo e não edita nada", () => {
    const access = resolveAccess({ role: "VIEWER", profile: null });
    expect(canAccess(access, "marketing")).toBe(true);
    expect(canAccess(access, "marketing", "edit")).toBe(false);
  });

  it("com perfil vale o nível de cada módulo; vazio = sem acesso", () => {
    const access = resolveAccess({
      role: "VIEWER",
      profile: { ...none, administrativo: "EDIT", marketing: "VIEW" },
    });
    expect(canAccess(access, "administrativo", "edit")).toBe(true);
    expect(canAccess(access, "marketing")).toBe(true);
    expect(canAccess(access, "marketing", "edit")).toBe(false);
    expect(canAccess(access, "financeiro")).toBe(false);
    expect(hasAnyModule(access)).toBe(true);
    expect(hasAnyModule(resolveAccess({ role: "VIEWER", profile: none }))).toBe(false);
  });
});

describe("moduleForPath", () => {
  it.each([
    ["/shows/abc/editar", "administrativo"],
    ["/ensaios", "administrativo"],
    ["/repertorios/novo", "administrativo"],
    ["/financeiro/lancamentos", "financeiro"],
    ["/fluxo", "marketing"],
    ["/explorar", "marketing"],
    ["/epk", "marketing"],
    ["/epk/previa", "marketing"],
    ["/abordagem/nova", "marketing"],
    ["/integracoes/agenda", "configuracoes"],
    ["/banda/perfis", "configuracoes"],
    ["/inicio", null],
    ["/notificacoes", null],
  ])("%s → %s", (path, module) => {
    expect(moduleForPath(path)).toBe(module);
  });
});

describe("textos e escolha do acesso", () => {
  it("resumo do perfil", () => {
    expect(profileSummary({ ...none, administrativo: "EDIT", financeiro: "VIEW" })).toBe(
      "Administrativo: editar · Financeiro: visualizar",
    );
    expect(profileSummary(none)).toBe("Sem acesso a nenhum módulo");
  });

  it("select único de acesso: papel ou perfil", () => {
    expect(accessChoiceValue("ADMIN", "p1")).toBe("ADMIN");
    expect(accessChoiceValue("VIEWER", null)).toBe("VIEWER");
    expect(accessChoiceValue("VIEWER", "p1")).toBe("perfil:p1");
    expect(parseAccessChoice("perfil:p1")).toEqual({ role: "VIEWER", profileId: "p1" });
    expect(parseAccessChoice("ADMIN")).toEqual({ role: "ADMIN", profileId: null });
    expect(parseAccessChoice("perfil:")).toEqual({ role: "VIEWER", profileId: null });
  });
});

describe("profileDeleteBlock", () => {
  it("bloqueia perfil em uso por integrantes ou pelo link", () => {
    expect(profileDeleteBlock(1, 0)).toBe("1 usuário usa este perfil. Troque o acesso dele antes de remover.");
    expect(profileDeleteBlock(2, 1)).toMatch(/^2 usuários usam/);
    expect(profileDeleteBlock(0, 1)).toMatch(/link de convite/);
    expect(profileDeleteBlock(0, 0)).toBeNull();
  });
});
