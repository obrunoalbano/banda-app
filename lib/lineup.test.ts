import { describe, expect, it } from "vitest";
import {
  bpsToInput,
  cacheShareLabel,
  cacheSplit,
  formatPercentBps,
  parsePercentToBps,
  percentOverflowError,
  pendingPayouts,
  toggleSplitExclusion,
  percentTotalBps,
  shareAmountCents,
} from "./lineup";

const nbsp = (s: string | null) => s?.replace(/ /g, " ");
const pct = (bps: number) => ({ cacheShareType: "PERCENT" as const, cachePercentBps: bps, cacheFixedCents: null });
const fixed = (cents: number) => ({ cacheShareType: "FIXED" as const, cachePercentBps: null, cacheFixedCents: cents });
const none = { cacheShareType: null, cachePercentBps: null, cacheFixedCents: null };

describe("porcentagem", () => {
  it("lê o campo com vírgula, ponto ou %", () => {
    expect(parsePercentToBps("12,5")).toBe(1250);
    expect(parsePercentToBps("12.5%")).toBe(1250);
    expect(parsePercentToBps(" 20 ")).toBe(2000);
    expect(parsePercentToBps("100")).toBe(10000);
    expect(parsePercentToBps("0,25")).toBe(25);
  });

  it("recusa vazio, zero, acima de 100 e mais de 2 casas", () => {
    for (const v of ["", "0", "100,01", "150", "12,345", "abc", "-5"]) expect(parsePercentToBps(v)).toBeNull();
  });

  it("formata", () => {
    expect(formatPercentBps(1250)).toBe("12,5%");
    expect(formatPercentBps(2000)).toBe("20%");
    expect(bpsToInput(1250)).toBe("12,5");
    expect(bpsToInput(null)).toBe("");
  });
});

describe("parte do cachê", () => {
  it("rótulo por tipo", () => {
    expect(cacheShareLabel(pct(1250))).toBe("12,5% do cachê");
    expect(nbsp(cacheShareLabel(fixed(30000)))).toBe("R$ 300,00 por show");
    expect(cacheShareLabel(none)).toBeNull();
  });

  it("valor de um cachê (porcentagem arredonda o centavo)", () => {
    expect(shareAmountCents(500000, pct(2000))).toBe(100000);
    expect(shareAmountCents(100001, pct(3333))).toBe(33330);
    expect(shareAmountCents(500000, fixed(30000))).toBe(30000);
    expect(shareAmountCents(500000, none)).toBe(0);
  });
});

describe("cacheSplit", () => {
  const lineup = [
    { id: "a", name: "Ana", ...pct(2500) },
    { id: "b", name: "Beto", ...fixed(50000) },
    { id: "c", name: "Carla", ...none },
  ];

  it("divide e mostra o que sobra para a banda (sem quem não tem parte)", () => {
    const split = cacheSplit(400000, lineup);
    expect(split.rows.map((r) => [r.name, r.amountCents])).toEqual([
      ["Ana", 100000],
      ["Beto", 50000],
    ]);
    expect(split.totalCents).toBe(150000);
    expect(split.remainderCents).toBe(250000);
  });

  it("sobra negativa quando os fixos passam do cachê", () => {
    expect(cacheSplit(30000, lineup).remainderCents).toBe(30000 - 7500 - 50000);
  });
});

describe("percentTotalBps", () => {
  const lineup = [
    { id: "a", ...pct(6000) },
    { id: "b", ...pct(3000) },
    { id: "c", ...fixed(1000) },
  ];

  it("soma só porcentagens e troca o integrante editado", () => {
    expect(percentTotalBps(lineup)).toBe(9000);
    expect(percentTotalBps(lineup, { bps: 2000 })).toBe(11000);
    expect(percentTotalBps(lineup, { id: "a", bps: 7000 })).toBe(10000);
    expect(percentTotalBps(lineup, { id: "b", bps: 0 })).toBe(6000);
  });

  it("erro acima de 100%", () => {
    expect(percentOverflowError(10000)).toBeNull();
    expect(percentOverflowError(11000)).toBe("As porcentagens dos integrantes somariam 110% do cachê (máximo 100%).");
  });
});

describe("pendingPayouts", () => {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  const lineup = [
    { id: "a", name: "Ana", createdAt: new Date("2026-11-01T15:00:00Z"), ...pct(2500) },
    { id: "b", name: "Beto", createdAt: new Date("2026-12-05T10:00:00Z"), ...fixed(50000) },
  ];
  const show = (id: string, receivedOn: string, paidMemberIds: string[] = []) => ({
    id,
    cacheCents: 400000,
    receivedOn: d(receivedOn),
    paidMemberIds,
  });

  it("soma só quem ainda não recebeu naquele show", () => {
    expect(pendingPayouts([show("s1", "2026-12-10")], lineup)[0].amountCents).toBe(100000 + 50000);
    expect(pendingPayouts([show("s1", "2026-12-10", ["a"])], lineup)[0].amountCents).toBe(50000);
    expect(pendingPayouts([show("s1", "2026-12-10", ["a", "b"])], lineup)).toEqual([]);
  });

  it("integrante cadastrado depois do recebimento não gera pendência", () => {
    expect(pendingPayouts([show("s0", "2026-11-20")], lineup)[0].amountCents).toBe(100000);
    expect(pendingPayouts([show("s0", "2026-10-20")], lineup)).toEqual([]);
    expect(pendingPayouts([show("s2", "2026-12-05")], lineup)[0].amountCents).toBe(150000);
  });
});

describe("integrante fora da divisão do show", () => {
  const lineup = [
    { id: "a", name: "Ana", ...pct(2500) },
    { id: "b", name: "Beto", ...fixed(50000) },
  ];

  it("quem não fez o show fica com 0 e a parte volta para a banda", () => {
    const split = cacheSplit(400000, lineup, ["a"]);
    expect(split.rows.map((r) => [r.id, r.excluded, r.amountCents])).toEqual([
      ["a", true, 0],
      ["b", false, 50000],
    ]);
    expect(split.totalCents).toBe(50000);
    expect(split.remainderCents).toBe(350000);
  });

  it("não gera repasse pendente", () => {
    const show = { id: "s", cacheCents: 400000, receivedOn: new Date("2026-12-10T00:00:00Z"), paidMemberIds: [] };
    const withDates = lineup.map((m) => ({ ...m, createdAt: new Date("2026-01-01T00:00:00Z") }));
    expect(pendingPayouts([{ ...show, excludedIds: ["a"] }], withDates)[0].amountCents).toBe(50000);
    expect(pendingPayouts([{ ...show, excludedIds: ["a", "b"] }], withDates)).toEqual([]);
  });

  it("tirar e incluir de novo", () => {
    expect(toggleSplitExclusion([], "a", false)).toEqual(["a"]);
    expect(toggleSplitExclusion(["a"], "a", false)).toEqual(["a"]);
    expect(toggleSplitExclusion(["a", "b"], "a", true)).toEqual(["b"]);
  });
});

describe("redistribuição de quem não fez o show", () => {
  const band = [
    { id: "a", name: "Ana", ...pct(2000) },
    { id: "b", name: "Beto", ...pct(2000) },
    { id: "c", name: "Caio", ...pct(2000) },
    { id: "d", name: "Davi", ...pct(2000) },
    { id: "f", name: "Fê", ...fixed(30000) },
  ];

  it("a porcentagem de quem faltou vai para quem tocou, proporcional", () => {
    const split = cacheSplit(400000, band, ["d"]);
    const byId = Object.fromEntries(split.rows.map((r) => [r.id, r]));
    // 4 × 20%, Davi faltou: 3 × 26,67% (80% ÷ 3).
    expect(byId.a).toMatchObject({ label: "26,67% do cachê", baseLabel: "20% do cachê", adjusted: true });
    expect(byId.a.amountCents).toBe(106666);
    expect(byId.d).toMatchObject({ excluded: true, amountCents: 0, adjusted: false });
    expect(byId.f).toMatchObject({ amountCents: 30000, adjusted: false });
    expect(split.totalCents).toBe(3 * 106666 + 30000);
    expect(split.remainderCents).toBeGreaterThanOrEqual(0);
  });

  it("proporcional a partes diferentes", () => {
    const lineup = [
      { id: "a", name: "Ana", ...pct(3000) },
      { id: "b", name: "Beto", ...pct(1000) },
      { id: "c", name: "Caio", ...pct(2000) },
    ];
    // Caio (20%) faltou: Ana 30 → 45%, Beto 10 → 15%.
    const split = cacheSplit(100000, lineup, ["c"]);
    expect(split.rows.map((r) => r.amountCents)).toEqual([45000, 15000, 0]);
    expect(split.remainderCents).toBe(40000);
  });

  it("fixo de quem faltou fica para a banda; sem ninguém com % tocando, a % fica para a banda", () => {
    expect(cacheSplit(400000, band, ["f"]).rows.find((r) => r.id === "a")).toMatchObject({
      adjusted: false,
      amountCents: 80000,
    });
    const onlyFixedPlaying = cacheSplit(400000, band, ["a", "b", "c", "d"]);
    expect(onlyFixedPlaying.totalCents).toBe(30000);
  });

  it("repasse pendente usa a divisão redistribuída", () => {
    const withDates = band.map((m) => ({ ...m, createdAt: new Date("2026-01-01T00:00:00Z") }));
    const show = {
      id: "s",
      cacheCents: 400000,
      receivedOn: new Date("2026-12-10T00:00:00Z"),
      paidMemberIds: ["a"],
      excludedIds: ["d"],
    };
    expect(pendingPayouts([show], withDates)[0].amountCents).toBe(2 * 106666 + 30000);
  });
});
