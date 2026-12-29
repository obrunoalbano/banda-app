import { ProPriceCard } from "@/components/plan/ProPriceCard";
import { SubscriptionCard } from "@/components/plan/SubscriptionCard";
import { Alert } from "@/components/ui/Alert";
import { CheckIcon, NotIncludedIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass, cx } from "@/components/ui/styles";
import { firstChargeAt, isManageable, type SubscribeState } from "@/lib/billing";
import { EPK_LIMITS } from "@/lib/epk";
import { formatDateOnly } from "@/lib/format";
import { OUTREACH_LIMITS } from "@/lib/outreach";
import { FREE_LIMITS, isEndingSoon, planDateLabel } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { requireBandContext } from "@/lib/session";
import { todayDateOnly } from "@/lib/shows";
import { isBillingEnabled, isPixEnabled } from "@/lib/stripe";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Plano" };

/** Linha da comparação. `true` = tem; `false` = não tem; texto = quanto tem. */
type PlanRow = [label: string, free: string | boolean, pro: string | boolean];

const COMPARISON: { title: string; rows: PlanRow[] }[] = [
  {
    title: "Administrativo",
    rows: [
      ["Casas e shows", "Ilimitados", "Ilimitados"],
      ["Ensaios com presença", "Ilimitados", "Ilimitados"],
      ["Repertórios", String(FREE_LIMITS.repertoires), "Ilimitados"],
    ],
  },
  {
    title: "Financeiro",
    rows: [
      ["Cachê e pagamento em cada show", true, true],
      ["Divisão do cachê e repasse com Pix", false, true],
      ["Caixa da banda", false, true],
      ["Lançamentos e planilha", false, true],
    ],
  },
  {
    title: "Marketing",
    rows: [
      ["Contatos recebidos", "Todos", "Todos"],
      ["Fluxo de contatos", false, true],
      ["Explorar Palcos", false, true],
      ["Mensagens de Abordagem", String(FREE_LIMITS.outreachMessages), `Até ${OUTREACH_LIMITS.perBand}`],
      ["Texto gerado com IA", `${FREE_LIMITS.aiPerWeek} por semana`, `${OUTREACH_LIMITS.aiPerDay} por dia`],
      [
        "EPK",
        `Capa, release e ${FREE_LIMITS.epkVideos} vídeo`,
        `Completo: ${EPK_LIMITS.photos} fotos, ${EPK_LIMITS.videos} vídeos e ${EPK_LIMITS.testimonials} depoimentos`,
      ],
    ],
  },
  {
    title: "Configurações",
    rows: [
      ["Usuários e integrantes", "Ilimitados", "Ilimitados"],
      ["Páginas da banda", "Com a marca banda app", "Sem a marca"],
      ["Perfis de acesso", false, true],
    ],
  },
];

const QUESTIONS = [
  {
    q: "E se a banda não assinar?",
    a: "Ela continua no Grátis. O que foi criado no Pro fica guardado e volta quando assinar.",
  },
  { q: "Quem paga?", a: "É uma assinatura por banda. Os outros usuários não pagam nada." },
  {
    q: "Dá para desistir?",
    a: "Sim. Nos primeiros 7 dias, o valor é devolvido. Depois, o Pro vale até o fim do período pago.",
  },
];

function PlanValue({ value }: { value: string | boolean }) {
  if (typeof value === "string") return value;
  const Icon = value ? CheckIcon : NotIncludedIcon;
  return (
    <span className={cx("inline-flex items-center gap-1.5", !value && "font-normal text-fg-subtle")}>
      <Icon className="size-4 shrink-0" aria-hidden />
      {value ? "Sim" : "Não"}
    </span>
  );
}

type PageProps = { searchParams: Promise<{ assinatura?: string | string[] }> };

/** Planos da banda: o de hoje, a assinatura e a comparação. Todo usuário da banda vê. */
export default async function PlanoPage({ searchParams }: PageProps) {
  const { bandId, bandName, isAdmin, plan } = await requireBandContext();
  const [{ assinatura }, band, members] = await Promise.all([
    searchParams,
    prisma.band.findUniqueOrThrow({
      where: { id: bandId },
      select: {
        proRequestedAt: true,
        proRequestedCycle: true,
        subscription: { select: { status: true, cycle: true, accessUntil: true } },
      },
    }),
    prisma.lineupMember.count({ where: { bandId } }),
  ]);
  const until = planDateLabel(plan);
  const trial = plan.isPro && plan.source === "teste";
  const automatic = plan.renewal === "automatica";
  const sub = band.subscription;
  const manageable = isManageable(sub?.status);
  const billing = isBillingEnabled();
  const state: SubscribeState = {
    mode: !billing ? "pedido" : manageable ? "regularizar" : "pagar",
    requested: band.proRequestedAt !== null,
  };
  // Quem ainda tem dias de Pro só paga depois deles.
  const firstCharge = firstChargeAt(plan, new Date());
  const note = !billing
    ? "A equipe combina o pagamento com você. Cancele quando quiser."
    : [
        isPixEnabled() ? "Pague com cartão ou Pix." : "Pague com cartão de crédito.",
        ...(firstCharge ? [`A primeira cobrança é só em ${formatDateOnly(todayDateOnly(new Date(firstCharge * 1000)))}.`] : []),
        "Cancele quando quiser.",
      ].join(" ");

  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title="Plano"
        description={
          !plan.isPro
            ? `A banda ${bandName} está no Grátis.`
            : automatic
              ? `A banda ${bandName} está no Pro, com renovação automática.`
              : trial
                ? `A banda ${bandName} está testando o Pro até ${until}.`
              : `A banda ${bandName} está no Pro até ${until}.`
        }
      />

      {assinatura === "ok" && plan.isPro ? (
        <Alert tone="success" className="mb-4">
          Assinatura feita. Obrigado por assinar o Pro!
        </Alert>
      ) : assinatura === "processando" && !manageable ? (
        <Alert tone="info" className="mb-4">
          O pagamento ainda está sendo confirmado. O Pro é liberado assim que ele passar.
        </Alert>
      ) : null}
      {billing && sub?.status && manageable ? (
        <SubscriptionCard
          cycle={sub.cycle ?? "MENSAL"}
          status={sub.status}
          accessUntil={sub.accessUntil}
          plan={plan}
          isAdmin={isAdmin}
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-[5fr_7fr]">
        <section aria-label="Plano Grátis" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
          <h2 className="flex min-h-10 items-center text-base font-semibold text-fg">Grátis</h2>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="tabular text-3xl font-semibold tracking-tight text-fg">R$ 0</span>
            <span className="text-sm text-fg-muted">sem prazo</span>
          </p>
          <p className="text-sm text-fg-muted">
            Organiza a banda: shows, casas, ensaios, contatos e um EPK simples para enviar.
          </p>
          <p className={cx("mt-auto pt-2 text-sm", plan.isPro ? "text-fg-muted" : "font-medium text-fg")}>
            {!plan.isPro
              ? "É o plano da banda hoje."
              : automatic
                ? "A banda volta para cá se cancelar o Pro."
                : trial
                  ? "A banda vem para cá no fim do teste, se não assinar."
                  : "A banda vem para cá se não renovar o Pro."}
          </p>
        </section>
        <ProPriceCard
          isAdmin={isAdmin}
          state={state}
          initialCycle={(manageable ? sub?.cycle : band.proRequestedCycle) ?? "MENSAL"}
          subscribed={plan.isPro && !trial && (manageable || !isEndingSoon(plan))}
          renew={plan.isPro && !trial}
          members={members}
          note={note}
        />
      </div>

      <div className="mt-8 flex flex-col gap-6">
        {COMPARISON.map(({ title, rows }) => (
          <table key={title} className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">{title}: Grátis e Pro</caption>
            <thead>
              <tr className="border-y border-line bg-surface-muted">
                <th scope="col" className="w-[40%] px-2 py-2.5 font-semibold text-fg sm:px-4">
                  {title}
                </th>
                <th scope="col" className="w-[28%] px-2 py-2.5 text-xs font-medium text-fg-muted sm:px-4">
                  Grátis
                </th>
                <th scope="col" className="w-[32%] px-2 py-2.5 text-xs font-medium text-fg-muted sm:px-4">
                  Pro
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, free, pro]) => (
                <tr key={label} className="border-b border-line align-top">
                  <th scope="row" className="break-words px-2 py-3 font-normal text-fg sm:px-4">
                    {label}
                  </th>
                  <td className="break-words px-2 py-3 text-fg sm:px-4">
                    <PlanValue value={free} />
                  </td>
                  <td className="break-words px-2 py-3 font-medium text-fg sm:px-4">
                    <PlanValue value={pro} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>

      <dl className="mt-8 grid gap-6 border-t border-line pt-6 text-sm md:grid-cols-3">
        {QUESTIONS.map(({ q, a }) => (
          <div key={q}>
            <dt className="font-medium text-fg">{q}</dt>
            <dd className="mt-1 text-fg-muted">{a}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
