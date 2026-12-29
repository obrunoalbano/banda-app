import { describe, expect, it } from "vitest";
import { PRICE_LOOKUP_KEYS } from "@/lib/billing";
import { PLAN_PRICE } from "@/lib/plans";
import { PRICES } from "../scripts/stripe-catalog.mjs";

describe("catálogo do Stripe", () => {
  it("cria os mesmos preços que o app mostra", () => {
    expect(PRICES.map((p: (typeof PRICES)[number]) => [p.lookup_key, p.unit_amount, p.interval])).toEqual([
      [PRICE_LOOKUP_KEYS.MENSAL, PLAN_PRICE.monthlyCents, "month"],
      [PRICE_LOOKUP_KEYS.ANUAL, PLAN_PRICE.yearlyCents, "year"],
    ]);
  });
});
