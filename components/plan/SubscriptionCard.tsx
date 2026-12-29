import type { PlanCycle } from "@/app/generated/prisma/enums";
import { ManageSubscriptionButton } from "@/components/plan/SubscribeButton";
import { Badge } from "@/components/ui/Badge";
import { formatDateOnly } from "@/lib/format";
import { formatCents } from "@/lib/money";
import { PLAN_CYCLE_LABELS, PLAN_PRICE, type BandPlan } from "@/lib/plans";

/** Assinatura da banda no Stripe: próxima cobrança, pagamento que falhou ou cancelamento marcado. */
export function SubscriptionCard({
  cycle,
  status,
  accessUntil,
  plan,
  isAdmin,
}: {
  cycle: PlanCycle;
  status: string;
  accessUntil: Date | null;
  plan: BandPlan;
  isAdmin: boolean;
}) {
  const price = formatCents(cycle === "ANUAL" ? PLAN_PRICE.yearlyCents : PLAN_PRICE.monthlyCents);
  const until = accessUntil ? formatDateOnly(accessUntil) : null;
  const late = plan.renewal === "atrasada";
  const pending = !late && (status === "past_due" || status === "unpaid");
  const text = plan.nextChargeOn
    ? `${status === "trialing" ? "A primeira cobrança" : "A próxima cobrança"}, de ${price}, é em ${formatDateOnly(plan.nextChargeOn)}.`
    : late
      ? `O último pagamento não passou. Atualize a forma de pagamento até ${until} para a banda continuar no Pro.`
      : pending
        ? "O último pagamento não passou. Atualize a forma de pagamento para a banda voltar ao Pro."
        : `A assinatura não vai renovar. ${until ? `O Pro vale até ${until}. ` : ""}Para continuar, renove em Gerenciar assinatura.`;
  return (
    <section className="mb-4 flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-xl">
        <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-fg">
          Assinatura {PLAN_CYCLE_LABELS[cycle].toLowerCase()}
          {late || pending ? <Badge tone="warning">Pagamento pendente</Badge> : null}
          {!plan.nextChargeOn && !late && !pending ? <Badge>Cancelada</Badge> : null}
        </h2>
        <p className="mt-1 text-sm text-fg-muted">{text}</p>
      </div>
      {isAdmin ? (
        <ManageSubscriptionButton
          label={late || pending ? "Regularizar pagamento" : undefined}
          variant={late || pending ? "primary" : "secondary"}
        />
      ) : null}
    </section>
  );
}
