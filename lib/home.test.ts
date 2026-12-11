import { describe, expect, it } from "vitest";
import { receivableTotals } from "./home";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const today = d("2026-12-11");
const show = (over: object) => ({
  cacheCents: 100000,
  paymentStatus: "AGUARDANDO_PAGAMENTO" as const,
  date: d("2026-12-20"),
  paymentDueDate: null,
  cancelledAt: null,
  ...over,
});

describe("receivableTotals", () => {
  it("soma cachês não pagos e receitas pendentes; separa o atrasado", () => {
    const totals = receivableTotals(
      [show({}), show({ date: d("2026-12-01"), cacheCents: 50000 })],
      [{ type: "RECEITA", amountCents: 20000, date: d("2026-12-05"), paidAt: null }],
      today,
    );
    expect(totals).toEqual({ totalCents: 170000, overdueCents: 70000, count: 3 });
  });

  it("ignora pago, cancelado, sem cachê, despesa e receita recebida", () => {
    const totals = receivableTotals(
      [show({ paymentStatus: "PAGO" }), show({ cancelledAt: d("2026-12-02") }), show({ cacheCents: null })],
      [
        { type: "DESPESA", amountCents: 9000, date: d("2026-12-05"), paidAt: null },
        { type: "RECEITA", amountCents: 9000, date: d("2026-12-05"), paidAt: d("2026-12-06") },
      ],
      today,
    );
    expect(totals).toEqual({ totalCents: 0, overdueCents: 0, count: 0 });
  });

  it("vencimento próprio do cachê define o atraso", () => {
    const totals = receivableTotals([show({ date: d("2026-12-01"), paymentDueDate: d("2026-12-30") })], [], today);
    expect(totals.overdueCents).toBe(0);
  });
});
