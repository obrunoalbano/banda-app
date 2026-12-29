"use client";

import type { PlanCycle } from "@/app/generated/prisma/enums";
import { SubscribeButton } from "@/components/plan/SubscribeButton";
import { cx } from "@/components/ui/styles";
import type { SubscribeState } from "@/lib/billing";
import { formatCents } from "@/lib/money";
import { PLAN_CYCLE_LABELS, PLAN_PRICE } from "@/lib/plans";
import { useState } from "react";

const CYCLES: PlanCycle[] = ["MENSAL", "ANUAL"];

/** Preço do Pro com a troca mensal/anual e o botão de assinar. */
export function ProPriceCard({
  isAdmin,
  state,
  initialCycle,
  subscribed,
  renew,
  members,
  note,
}: {
  isAdmin: boolean;
  state: SubscribeState;
  initialCycle: PlanCycle;
  /** Já é o plano da banda: sem botão. */
  subscribed: boolean;
  /** Assinatura nos últimos dias: o botão fala em renovar. */
  renew: boolean;
  /** Integrantes da formação, para mostrar quanto dá para cada um. */
  members: number;
  /** Como e quando a banda paga, ao lado do botão. */
  note: string;
}) {
  const [cycle, setCycle] = useState<PlanCycle>(initialCycle);
  const yearly = cycle === "ANUAL";
  return (
    <section aria-label="Plano Pro" className="flex flex-col gap-3 rounded-lg border-2 border-primary bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-fg">Pro</h2>
        <div role="group" aria-label="Forma de cobrança" className="flex rounded-md border border-line bg-surface-muted p-0.5">
          {CYCLES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={cycle === c}
              onClick={() => setCycle(c)}
              className={cx(
                "min-h-9 rounded px-3 text-sm",
                cycle === c ? "bg-surface font-medium text-fg shadow-sm" : "text-fg-muted hover:text-fg",
              )}
            >
              {PLAN_CYCLE_LABELS[c]}
            </button>
          ))}
        </div>
      </div>
      <p className="flex flex-wrap items-baseline gap-x-2" aria-live="polite">
        <span className="tabular text-3xl font-semibold tracking-tight text-fg">
          {formatCents(yearly ? PLAN_PRICE.yearlyCents : PLAN_PRICE.monthlyCents)}
        </span>
        <span className="text-sm text-fg-muted">{yearly ? "por ano, por banda" : "por mês, por banda"}</span>
      </p>
      {yearly ? (
        <p className="text-sm text-fg-muted">
          Equivale a {formatCents(Math.round(PLAN_PRICE.yearlyCents / 12))} por mês: 2 meses grátis.
        </p>
      ) : members > 1 ? (
        <p className="text-sm text-fg-muted">
          Em uma banda de {members} integrantes, dá {formatCents(Math.ceil(PLAN_PRICE.monthlyCents / members))} para cada
          um.
        </p>
      ) : null}
      <p className="text-sm text-fg">
        Cuida do dinheiro e ajuda a fechar mais shows: divisão do cachê, caixa, Fluxo de contatos, Explorar Palcos e EPK
        completo.
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
        {subscribed ? (
          <p className="text-sm font-medium text-fg">É o plano da banda hoje.</p>
        ) : (
          <>
            <SubscribeButton isAdmin={isAdmin} state={state} cycle={cycle} label={renew ? "Renovar o Pro" : undefined} />
            {isAdmin && !(state.mode === "pedido" && state.requested) ? (
              <span className="text-sm text-fg-muted sm:max-w-xs">{note}</span>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
