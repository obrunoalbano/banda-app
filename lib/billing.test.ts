import { describe, expect, it } from "vitest";
import { firstChargeAt, isManageable, subscriptionAccess, type StripeSubscriptionState } from "./billing";

const day = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const at = (iso: string) => new Date(iso).getTime() / 1000;
const sub = (over: Partial<StripeSubscriptionState> = {}): StripeSubscriptionState => ({
  status: "active",
  periodStart: at("2027-01-10T15:00:00Z"),
  periodEnd: at("2027-02-10T15:00:00Z"),
  cancelAtPeriodEnd: false,
  cancelAt: null,
  endedAt: null,
  ...over,
});

describe("subscriptionAccess", () => {
  it("ativa: próxima cobrança no fim do período, com 10 dias de tolerância", () => {
    expect(subscriptionAccess(sub(), null)).toEqual({ accessUntil: day("2027-02-20"), nextChargeOn: day("2027-02-10") });
    expect(subscriptionAccess(sub({ status: "trialing" }), null).nextChargeOn).toEqual(day("2027-02-10"));
  });

  it("cancelada para o fim do período: vale até lá, sem tolerância", () => {
    const expected = { accessUntil: day("2027-02-10"), nextChargeOn: null };
    expect(subscriptionAccess(sub({ cancelAtPeriodEnd: true }), null)).toEqual(expected);
    // O portal também pode marcar uma data em vez da opção.
    expect(subscriptionAccess(sub({ cancelAt: at("2027-02-10T15:00:00Z") }), null)).toEqual(expected);
  });

  it("período que acaba à meia-noite de Brasília: o último dia é o anterior", () => {
    const ends = { periodEnd: at("2027-01-14T03:00:00Z"), cancelAtPeriodEnd: true };
    expect(subscriptionAccess(sub({ status: "trialing", ...ends }), null).accessUntil).toEqual(day("2027-01-13"));
  });

  it("atrasada: a tolerância conta do vencimento, não do período novo", () => {
    expect(subscriptionAccess(sub({ status: "past_due" }), day("2027-01-20"))).toEqual({
      accessUntil: day("2027-01-20"),
      nextChargeOn: null,
    });
  });

  it("encerrada: nunca aumenta o prazo", () => {
    // Atrasou, a tolerância acabou no dia 20 e o Stripe só encerrou no dia 31.
    const late = sub({ status: "canceled", endedAt: at("2027-01-31T15:00:00Z") });
    expect(subscriptionAccess(late, day("2027-01-20")).accessUntil).toEqual(day("2027-01-20"));
    // Devolução no 3º dia: acaba no dia.
    const refund = sub({ status: "canceled", endedAt: at("2027-01-13T15:00:00Z") });
    expect(subscriptionAccess(refund, day("2027-02-20")).accessUntil).toEqual(day("2027-01-13"));
  });

  it("primeiro pagamento incompleto não libera nada", () => {
    expect(subscriptionAccess(sub({ status: "incomplete" }), null)).toEqual({ accessUntil: null, nextChargeOn: null });
  });
});

describe("firstChargeAt", () => {
  const now = new Date("2027-01-10T15:00:00Z");
  it("no Grátis cobra na hora", () => {
    expect(firstChargeAt({ isPro: false, lastDay: day("2027-01-05") }, now)).toBeNull();
  });
  it("com teste sobrando, cobra à meia-noite depois do último dia", () => {
    expect(firstChargeAt({ isPro: true, lastDay: day("2027-01-20") }, now)).toBe(at("2027-01-21T03:00:00Z"));
  });
  it("nos últimos dias respeita as 48 horas que o Stripe exige", () => {
    const min = at("2027-01-12T15:00:00Z");
    expect(firstChargeAt({ isPro: true, lastDay: day("2027-01-10") }, now)).toBeGreaterThan(min);
    expect(firstChargeAt({ isPro: true, lastDay: day("2027-01-11") }, now)).toBeGreaterThan(min);
  });
});

describe("isManageable", () => {
  it("só bloqueia assinatura nova enquanto a anterior existir", () => {
    expect(["trialing", "active", "past_due", "unpaid", "paused"].every(isManageable)).toBe(true);
    expect(["canceled", "incomplete", "incomplete_expired", null, undefined].some(isManageable)).toBe(false);
  });
});
