import { describe, expect, it } from "vitest";
import { teamEmail } from "./team-email";

const url = "https://app.test/admin/usuarios/bandas/b1";
const flat = (s: string) => s.replace(/\u00a0/g, " ");

describe("teamEmail", () => {
  it("pedido do Pro: plano, valor e link", () => {
    const e = teamEmail({ type: "pedido", cycle: "ANUAL" }, "Vila Norte", url);
    expect(e.subject).toBe("Vila Norte pediu o Pro");
    expect(flat(e.text)).toContain("Plano anual, R$ 399,00.");
    expect(e.text).toContain(url);
    expect(e.html).toContain(`href="${url}"`);
  });

  it("pagamento atrasado: vencimento e fim da tolerância", () => {
    const e = teamEmail({ type: "atraso", cycle: "MENSAL", accessUntil: new Date("2027-01-05T00:00:00Z") }, "Rua Sete", url);
    expect(e.subject).toBe("Pagamento atrasado: Rua Sete");
    expect(e.text).toContain("Plano mensal, venceu em 26/12/2026. Sem pagamento, o Pro acaba em 05/01/2027.");
    expect(teamEmail({ type: "atraso", cycle: null, accessUntil: null }, "X", url).text).toContain("Plano Pro.");
  });

  it("nome da banda não injeta HTML nem quebra o assunto", () => {
    const e = teamEmail({ type: "pedido", cycle: "MENSAL" }, `<img src=x>\r\nBcc: a@b.c ${"y".repeat(200)}`, url);
    expect(e.html).not.toContain("<img");
    expect(e.subject).not.toMatch(/[\r\n]/);
    expect(e.subject.length).toBeLessThan(110);
  });
});
