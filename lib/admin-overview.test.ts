import { describe, expect, it } from "vitest";
import { attentionFor, attentionList, bandsByPlanGroup, planDateHint, planTotals, subscribersHint, trialHint, type OverviewBand } from "./admin-overview";
import { resolvePlan } from "./plans";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const today = d("2026-12-29");
const now = new Date("2026-12-29T15:00:00.000Z");

const band = (over: Partial<OverviewBand> = {}): OverviewBand => ({
  id: "b",
  name: "Vila Norte",
  phone: "19900000000",
  createdAt: d("2026-11-01"),
  trialEndsOn: d("2027-02-27"),
  proUntil: null,
  freeAcceptedAt: null,
  proRequestedAt: null,
  proRequestedCycle: null,
  subscription: null,
  ...over,
});
const sub = (over: Partial<NonNullable<OverviewBand["subscription"]>> = {}) => ({
  subscriptionId: "sub_1",
  status: "active",
  cycle: "MENSAL" as const,
  accessUntil: d("2027-01-30"),
  nextChargeOn: d("2027-01-20"),
  createdAt: d("2026-12-01"),
  updatedAt: d("2026-12-01"),
  ...over,
});
const ended = d("2026-11-16");
const item = (over: Partial<OverviewBand>) => attentionFor(band(over), today, now);

describe("attentionFor", () => {
  it("banda em dia não aparece", () => {
    expect(item({})).toBeNull();
    expect(item({ trialEndsOn: ended, subscription: sub() })).toBeNull();
  });

  it("teste acabando: do 5º dia até o último", () => {
    expect(item({ trialEndsOn: d("2027-01-04") })).toBeNull();
    expect(item({ trialEndsOn: d("2027-01-03") })).toMatchObject({ kind: "prazo", tag: "Teste acabando", text: "Acaba domingo, 03/01." });
    expect(item({ trialEndsOn: d("2026-12-30") })?.text).toBe("Acaba amanhã.");
    expect(item({ trialEndsOn: today })?.text).toBe("Acaba hoje.");
  });

  it("teste acabou: some quando a banda escolhe ou depois de 7 dias", () => {
    const yesterday = d("2026-12-28");
    expect(item({ trialEndsOn: yesterday })).toMatchObject({
      tag: "Teste acabou",
      text: "Acabou ontem. Ainda não escolheu entre Grátis e Pro.",
    });
    expect(item({ trialEndsOn: yesterday, freeAcceptedAt: now })).toBeNull();
    expect(item({ trialEndsOn: d("2026-12-22") })).not.toBeNull();
    expect(item({ trialEndsOn: d("2026-12-21") })).toBeNull();
  });

  it("Pro liberado pela equipe ou cancelado: 'Pro acabando'", () => {
    expect(item({ trialEndsOn: ended, proUntil: d("2026-12-31") })?.tag).toBe("Pro acabando");
    const cancelled = sub({ nextChargeOn: null, accessUntil: d("2026-12-31") });
    expect(item({ trialEndsOn: ended, subscription: cancelled })?.tag).toBe("Pro acabando");
  });

  it("pagamento atrasado: vencimento 10 dias antes do fim da tolerância", () => {
    const late = sub({ status: "past_due", nextChargeOn: null, accessUntil: d("2027-01-05") });
    expect(item({ trialEndsOn: ended, subscription: late })).toMatchObject({
      kind: "pagamento",
      tone: "danger",
      text: "Plano mensal, venceu em 26/12/2026. Sem pagamento, o Pro acaba em 05/01/2027.",
    });
    const over = sub({ status: "unpaid", nextChargeOn: null, accessUntil: d("2026-12-20") });
    expect(item({ trialEndsOn: ended, subscription: over })?.text).toContain("O Pro acabou em 20/12/2026.");
  });

  it("pedido do Pro vem antes do fim do teste", () => {
    const asked = { trialEndsOn: today, proRequestedAt: new Date("2026-12-25T15:00:00Z"), proRequestedCycle: "ANUAL" as const };
    const r = item(asked);
    expect(r).toMatchObject({ kind: "pedido", tag: "Pediu o Pro" });
    expect(r?.text.replace(/\s/g, " ")).toBe("Plano anual, R$ 399,00. Pediu há 4 dias.");
  });

  it("parou no pagamento: depois de 1 hora e por 7 dias", () => {
    const opened = (iso: string) => item({ subscription: sub({ subscriptionId: null, status: null, accessUntil: null, nextChargeOn: null, createdAt: new Date(iso) }) });
    expect(opened("2026-12-29T14:30:00Z")).toBeNull();
    expect(opened("2026-12-26T15:00:00Z")).toMatchObject({ kind: "parou", text: "Abriu o pagamento do Pro há 3 dias e não terminou." });
    expect(opened("2026-12-22T14:00:00Z")).toBeNull();
    const failed = sub({ status: "incomplete", accessUntil: null, nextChargeOn: null, updatedAt: new Date("2026-12-28T10:00:00Z") });
    expect(item({ subscription: failed })?.kind).toBe("parou");
  });
});

describe("attentionList", () => {
  it("ordena por urgência e, dentro do tipo, pela data", () => {
    const list = attentionList(
      [
        band({ id: "amanha", trialEndsOn: d("2026-12-30") }),
        band({ id: "ontem", trialEndsOn: d("2026-12-28") }),
        band({ id: "novo", proRequestedAt: new Date("2026-12-29T10:00:00Z") }),
        band({ id: "em-dia" }),
        band({ id: "antigo", proRequestedAt: new Date("2026-12-20T10:00:00Z") }),
        band({ id: "atrasada", trialEndsOn: ended, subscription: sub({ status: "past_due", nextChargeOn: null, accessUntil: d("2027-01-05") }) }),
      ],
      today,
      now,
    );
    expect(list.map((i) => i.bandId)).toEqual(["atrasada", "antigo", "novo", "ontem", "amanha"]);
  });
});

describe("planTotals", () => {
  it("separa teste, assinantes e Pro liberado; anual conta 1/12", () => {
    const paid = { trialEndsOn: ended };
    const t = planTotals(
      [
        band(),
        band({ trialEndsOn: d("2026-12-31") }),
        band({ ...paid, subscription: sub() }),
        band({ ...paid, subscription: sub({ status: "past_due", nextChargeOn: null, accessUntil: d("2027-01-05") }) }),
        band({ ...paid, subscription: sub({ cycle: "ANUAL" }) }),
        // Cancelada (não renova) e atrasada com a tolerância vencida: fora da receita.
        band({ ...paid, subscription: sub({ nextChargeOn: null }) }),
        band({ ...paid, subscription: sub({ status: "past_due", nextChargeOn: null, accessUntil: d("2026-12-20") }) }),
        band({ ...paid, proUntil: d("2027-03-01") }),
        band({ trialEndsOn: ended }),
      ],
      today,
    );
    expect(t).toEqual({
      trial: 2,
      trialEndingSoon: 1,
      firstTrialEnd: d("2026-12-31"),
      monthly: 2,
      yearly: 1,
      released: 1,
      monthlyRevenueCents: 2 * 3990 + 3325,
    });
  });

  it("assinou durante o teste: conta como assinante, não como teste", () => {
    const t = planTotals([band({ subscription: sub({ status: "trialing" }) })], today);
    expect(t).toMatchObject({ trial: 0, monthly: 1 });
  });
});

describe("grupos do plano", () => {
  const paid = { trialEndsOn: ended };
  const bands = [
    band({ id: "teste" }),
    band({ id: "acaba-antes", trialEndsOn: d("2026-12-31") }),
    band({ id: "assinou-no-teste", subscription: sub({ status: "trialing" }) }),
    band({ id: "atrasada", ...paid, subscription: sub({ status: "past_due", nextChargeOn: null, accessUntil: d("2027-01-05") }) }),
    band({ id: "cancelada", ...paid, subscription: sub({ nextChargeOn: null }) }),
    band({ id: "liberada", ...paid, proUntil: d("2027-03-01") }),
    band({ id: "acabou", ...paid }),
    band({ id: "tolerancia-vencida", ...paid, subscription: sub({ status: "past_due", nextChargeOn: null, accessUntil: d("2026-12-20") }) }),
  ];
  it("cada banda fica em um grupo só", () => {
    expect(bandsByPlanGroup(bands, today)).toEqual({
      teste: ["acaba-antes", "teste"],
      assinante: ["atrasada", "assinou-no-teste"],
      prazo: ["cancelada", "liberada"],
      gratis: ["tolerancia-vencida", "acabou"],
    });
  });
  it("data que importa em cada plano", () => {
    expect(bands.map((b) => planDateHint(resolvePlan(b, today)))).toEqual([
      "Até 27/02/2027",
      "Até 31/12/2026",
      "Próxima cobrança em 20/01/2027",
      "Pagamento atrasado, Pro até 05/01/2027",
      "Até 30/01/2027",
      "Até 01/03/2027",
      null,
      null,
    ]);
  });
});

describe("textos dos números", () => {
  it("assinantes", () => {
    expect(subscribersHint({ monthly: 4, yearly: 1, released: 0 })).toBe("4 mensais e 1 anual");
    expect(subscribersHint({ monthly: 1, yearly: 0, released: 2 })).toBe("1 mensal · 2 com Pro liberado pela equipe");
    expect(subscribersHint({ monthly: 0, yearly: 0, released: 0 })).toBe("Ninguém assinou ainda");
  });
  it("teste", () => {
    expect(trialHint({ trial: 3, trialEndingSoon: 0, firstTrialEnd: d("2027-02-27") })).toBe("O primeiro acaba em 27/02/2027");
    expect(trialHint({ trial: 3, trialEndingSoon: 1, firstTrialEnd: today })).toBe("1 acaba em até 5 dias");
    expect(trialHint({ trial: 0, trialEndingSoon: 0, firstTrialEnd: null })).toBe("Nenhuma banda em teste");
  });
});
