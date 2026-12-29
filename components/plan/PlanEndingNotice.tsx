import { EndingBanner } from "@/components/plan/EndingBanner";
import { formatCents } from "@/lib/money";
import { getPlanUsage, getSubscribeState } from "@/lib/plan-query";
import { endingTitle, isEndingSoon, PLAN_NOTICE_COOKIE, planDateLabel } from "@/lib/plans";
import type { BandContext } from "@/lib/session";
import { todayDateOnly, toDateOnlyString } from "@/lib/shows";
import { cookies } from "next/headers";

/** Aviso no Início nos últimos dias do Pro ou quando o pagamento não passou: só para quem administra e com os números da própria banda. */
export async function PlanEndingNotice({ ctx }: { ctx: BandContext }) {
  const { plan, bandId, bandName } = ctx;
  const late = plan.renewal === "atrasada";
  if (!ctx.isAdmin || !(late || isEndingSoon(plan))) return null;
  const dismissValue = `${bandId}:${toDateOnlyString(todayDateOnly())}`;
  if ((await cookies()).get(PLAN_NOTICE_COOKIE)?.value === dismissValue) return null;
  const [usage, subscribe] = await Promise.all([
    getPlanUsage(bandId),
    getSubscribeState(bandId),
  ]);
  const until = `Vai até ${planDateLabel(plan)}.`;
  const free = `a banda ${bandName} continua no Grátis e nada é apagado.`;
  return (
    <EndingBanner
      title={late ? "O pagamento do Pro não passou" : endingTitle(plan)}
      text={
        late
          ? `Atualize a forma de pagamento até ${planDateLabel(plan)}. Depois disso, ${free}`
          : subscribe.mode === "pedido" && subscribe.requested
          ? `${until} Seu pedido foi enviado: a equipe vai falar com você para combinar o pagamento.`
          : `${until} ${plan.source === "teste" ? "Se ninguém assinar" : "Se não renovar"}, ${free}`
      }
      dismissValue={dismissValue}
      done={[
        ...(usage.splitCents
          ? [
              {
                icon: "split" as const,
                strong: formatCents(usage.splitCents),
                label:
                  usage.splitMembers === 1 ? "repassados a 1 integrante" : `divididos entre ${usage.splitMembers} integrantes`,
              },
            ]
          : []),
        ...(usage.deals
          ? [
              {
                icon: "deals" as const,
                strong: String(usage.deals),
                label: usage.deals === 1 ? "negociação no Fluxo" : "negociações no Fluxo",
              },
            ]
          : []),
        ...(usage.epkEnabled ? [{ icon: "epk" as const, label: "EPK completo no ar" }] : []),
      ]}
    />
  );
}
