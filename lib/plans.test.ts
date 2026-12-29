import { describe, expect, it } from "vitest";
import {
  allowedIds,
  cycleEnd,
  endingTitle,
  isEndingSoon,
  isProPath,
  planAccess,
  planDateLabel,
  planLabel,
  resolvePlan,
  weekStart,
  type PlanDates,
} from "./plans";

const day = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const band = (over: Partial<PlanDates> = {}): PlanDates => ({
  createdAt: new Date("2026-12-29T15:00:00Z"),
  trialEndsOn: null,
  proUntil: null,
  subscription: null,
  freeAcceptedAt: null,
  ...over,
});

describe("resolvePlan", () => {
  it("banda nova: 15 dias de Pro, com o último dia incluído", () => {
    const first = resolvePlan(band(), day("2026-12-29"));
    expect(first).toMatchObject({ isPro: true, source: "teste", daysLeft: 15, choicePending: false });
    expect(first.lastDay).toEqual(day("2027-01-13"));
    expect(resolvePlan(band(), day("2027-01-13"))).toMatchObject({ isPro: true, daysLeft: 0 });
    expect(resolvePlan(band(), day("2027-01-14"))).toMatchObject({ isPro: false, choicePending: true });
  });

  it("conta o dia da criação no fuso de Brasília", () => {
    // 01h UTC do dia 30 ainda é dia 29 em Brasília.
    expect(resolvePlan(band({ createdAt: new Date("2026-12-30T01:00:00Z") }), day("2026-12-29")).daysLeft).toBe(15);
  });

  it("data gravada vale mais que a data de criação", () => {
    expect(resolvePlan(band({ trialEndsOn: day("2027-02-27") }), day("2027-02-01")).isPro).toBe(true);
  });

  it("assinatura liberada vale depois do teste; se for mais curta, vale o teste", () => {
    const today = day("2027-01-10");
    expect(resolvePlan(band({ proUntil: day("2027-02-10") }), today)).toMatchObject({
      isPro: true,
      source: "assinatura",
      daysLeft: 31,
    });
    expect(resolvePlan(band({ proUntil: day("2027-01-01") }), today)).toMatchObject({ isPro: true, source: "teste" });
  });

  it("assinatura no Stripe: renova, atrasa e acaba", () => {
    const paying = { status: "active", accessUntil: day("2027-02-20"), nextChargeOn: day("2027-02-10") };
    expect(resolvePlan(band({ subscription: paying }), day("2027-02-11"))).toMatchObject({
      isPro: true,
      source: "assinatura",
      renewal: "automatica",
      nextChargeOn: day("2027-02-10"),
    });
    const late = { ...paying, status: "past_due", nextChargeOn: null };
    expect(resolvePlan(band({ subscription: late }), day("2027-02-20"))).toMatchObject({ isPro: true, renewal: "atrasada" });
    expect(resolvePlan(band({ subscription: late }), day("2027-02-21"))).toMatchObject({ isPro: false, renewal: null });
  });

  it("liberação da equipe e assinatura: vale a que terminar depois", () => {
    const ending = { status: "active", accessUntil: day("2027-02-10"), nextChargeOn: null };
    const both = band({ proUntil: day("2027-06-01"), subscription: ending });
    expect(resolvePlan(both, day("2027-03-01"))).toMatchObject({ isPro: true, lastDay: day("2027-06-01"), renewal: null });
  });

  it("a escolha pelo Grátis só vale para o fim que já aconteceu", () => {
    const accepted = new Date("2027-01-14T12:00:00Z");
    expect(resolvePlan(band({ freeAcceptedAt: accepted }), day("2027-01-20")).choicePending).toBe(false);
    // Assinou depois e o Pro acabou de novo: pergunta outra vez.
    const again = band({ freeAcceptedAt: accepted, proUntil: day("2027-02-10") });
    expect(resolvePlan(again, day("2027-02-11"))).toMatchObject({ isPro: false, source: "assinatura", choicePending: true });
  });
});

describe("planAccess e isProPath", () => {
  const access = { administrativo: "EDIT", financeiro: "EDIT", marketing: "VIEW", configuracoes: null } as const;
  it("no Grátis só o Financeiro sai; o resto do acesso não muda", () => {
    expect(planAccess(access, { isPro: false })).toEqual({ ...access, financeiro: null });
    expect(planAccess(access, { isPro: true })).toEqual(access);
  });
  it("marca só o que é do Pro", () => {
    expect(["/financeiro", "/financeiro/lancamentos", "/fluxo", "/explorar", "/banda/perfis"].every(isProPath)).toBe(true);
    expect(["/shows", "/epk", "/abordagem", "/banda", "/banda/plano", "/contatos"].some(isProPath)).toBe(false);
  });
});

describe("allowedIds", () => {
  const ids = ["a", "b", "c", "d", "e"];
  it("sem escolha, ficam os mais antigos", () => {
    expect([...allowedIds(ids, 3)]).toEqual(["a", "b", "c"]);
  });
  it("respeita a escolha e completa a vaga de um escolhido removido", () => {
    expect([...allowedIds(ids, 3, ["e", "c", "b"])].sort()).toEqual(["b", "c", "e"]);
    expect([...allowedIds(ids, 3, ["e", "x", "b"])].sort()).toEqual(["a", "b", "e"]);
  });
  it("nunca passa do limite nem inclui id que não existe", () => {
    expect(allowedIds(ids, 2, ids).size).toBe(2);
    expect([...allowedIds(["a"], 3, ["z"])]).toEqual(["a"]);
  });
});

describe("textos", () => {
  it("nome do plano", () => {
    expect(planLabel({ isPro: true, source: "teste" })).toBe("Teste do Pro");
    expect(planLabel({ isPro: true, source: "assinatura" })).toBe("Pro");
    expect(planLabel({ isPro: false, source: "teste" })).toBe("Grátis");
  });
  it("contagem com singular e último dia", () => {
    expect(endingTitle({ source: "teste", daysLeft: 2 })).toBe("Faltam 2 dias do teste do Pro");
    expect(endingTitle({ source: "teste", daysLeft: 1 })).toBe("Falta 1 dia do teste do Pro");
    expect(endingTitle({ source: "assinatura", daysLeft: 0 })).toBe("O Pro termina hoje");
  });
  it("data com o dia da semana só quando está perto", () => {
    expect(planDateLabel({ lastDay: day("2026-12-30"), daysLeft: 1 })).toBe("quarta, 30/12");
    expect(planDateLabel({ lastDay: day("2027-02-27"), daysLeft: 60 })).toBe("27/02/2027");
  });
});

describe("weekStart", () => {
  it("a semana começa na segunda", () => {
    expect(weekStart(day("2026-12-28"))).toEqual(day("2026-12-28"));
    expect(weekStart(day("2027-01-03"))).toEqual(day("2026-12-28"));
    expect(weekStart(day("2027-01-04"))).toEqual(day("2027-01-04"));
  });
});

describe("cycleEnd e isEndingSoon", () => {
  it("conta um mês ou um ano", () => {
    expect(cycleEnd(day("2027-01-05"), "MENSAL")).toEqual(day("2027-02-05"));
    expect(cycleEnd(day("2026-12-29"), "MENSAL")).toEqual(day("2027-01-29"));
    expect(cycleEnd(day("2027-01-05"), "ANUAL")).toEqual(day("2028-01-05"));
  });
  it("não pula de mês no dia 31 nem em 29/02", () => {
    expect(cycleEnd(day("2027-01-31"), "MENSAL")).toEqual(day("2027-02-28"));
    expect(cycleEnd(day("2028-02-29"), "ANUAL")).toEqual(day("2029-02-28"));
  });
  it("avisa só nos últimos 5 dias e enquanto é Pro", () => {
    expect(isEndingSoon({ isPro: true, daysLeft: 5, renewal: null })).toBe(true);
    expect(isEndingSoon({ isPro: true, daysLeft: 6, renewal: null })).toBe(false);
    expect(isEndingSoon({ isPro: false, daysLeft: -1, renewal: null })).toBe(false);
    expect(isEndingSoon({ isPro: true, daysLeft: 2, renewal: "automatica" })).toBe(false);
  });
});
