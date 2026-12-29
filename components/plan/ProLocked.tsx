import { SubscribeButton } from "@/components/plan/SubscribeButton";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { CheckIcon, DownloadIcon, LockIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { DEAL_STEP_LABELS } from "@/lib/deals";
import { financeYears } from "@/lib/finance-query";
import { formatInteger } from "@/lib/format";
import { formatCents } from "@/lib/money";
import { canAccess, type BandModule } from "@/lib/permissions";
import { getSubscribeState } from "@/lib/plan-query";
import { PLAN_PRICE } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import type { BandContext } from "@/lib/session";
import { todayDateOnly } from "@/lib/shows";
import { STAGE_TYPE_LABELS } from "@/lib/stages";
import { redirect } from "next/navigation";

export type ProFeature = "financeiro" | "fluxo" | "explorar";

const FEATURES: Record<
  ProFeature,
  { module: BandModule; h1: string; description: string; title: string; text: string; points: string[] }
> = {
  financeiro: {
    module: "financeiro",
    h1: "Financeiro",
    description: "Caixa, divisão do cachê e lançamentos.",
    title: "Saiba quanto cada um recebe em cada show",
    text: "O cachê já entra dividido pela parte de cada integrante. Você copia a chave Pix, paga e marca o repasse.",
    points: [
      "Divisão refeita quando alguém não toca",
      "Caixa com o que é da banda e o que falta repassar",
      "Despesas por show e planilha do período",
    ],
  },
  fluxo: {
    module: "marketing",
    h1: "Fluxo de contatos",
    description: "Suas negociações, da primeira mensagem ao show fechado.",
    title: "Nenhuma negociação parada por esquecimento",
    text: "Cada contato vira um cartão. Você arrasta conforme a conversa avança e, ao ganhar, a casa já entra no cadastro.",
    points: [
      "Contatos do formulário e palcos no mesmo quadro",
      "Mensagem de Abordagem pronta para o WhatsApp",
      "Observações em cada negociação",
    ],
  },
  explorar: {
    module: "marketing",
    h1: "Explorar Palcos",
    description: "Casas que recebem música ao vivo, por cidade.",
    title: "Encontre onde tocar e fale com a casa",
    text: "A equipe do banda app cadastra e verifica os palcos. Você filtra por cidade e leva a casa para o Fluxo.",
    points: [
      "Contato direto por WhatsApp ou Instagram",
      "Filtros por cidade, tipo e palcos verificados",
      "Um toque para começar a negociação",
    ],
  },
};

const plural = (n: number, one: string, many: string) => `${formatInteger(n)} ${n === 1 ? one : many}`;
const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}` : items.join("");

/** Linhas da prévia (nome, detalhe e o que aparece à direita). */
function PreviewRows({ rows }: { rows: { name: string; detail: string; end: React.ReactNode }[] }) {
  return (
    <ul className="divide-y divide-line rounded-md border border-line bg-surface px-3">
      {rows.map((r) => (
        <li key={r.name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-medium text-fg">{r.name}</span>
            <span className="block truncate text-xs text-fg-subtle">{r.detail}</span>
          </span>
          {r.end}
        </li>
      ))}
    </ul>
  );
}

function PreviewTitle({ children, end }: { children: React.ReactNode; end?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3 text-sm font-semibold text-fg">
      <p>{children}</p>
      {end}
    </div>
  );
}

const SPLIT_EXAMPLE = [
  ["Voz", "25%", 60000],
  ["Guitarra", "25%", 60000],
  ["Baixo", "20%", 48000],
  ["Bateria", "20%", 48000],
  ["Caixa da banda", "10%", 24000],
] as const;

async function Preview({ feature }: { feature: ProFeature }) {
  if (feature === "financeiro") {
    return (
      <>
        <PreviewTitle end={<span className="tabular">{formatCents(240000)}</span>}>Exemplo de divisão</PreviewTitle>
        <PreviewRows
          rows={SPLIT_EXAMPLE.map(([name, share, cents]) => ({
            name,
            detail: share,
            end: <span className="tabular shrink-0 font-medium text-fg">{formatCents(cents)}</span>,
          }))}
        />
      </>
    );
  }
  if (feature === "fluxo") {
    return (
      <>
        <PreviewTitle>Exemplo de quadro</PreviewTitle>
        <div className="grid grid-cols-3 gap-2 text-xs">
          {(
            [
              ["PRIMEIRO_CONTATO", ["Bar do Centro", "Festa da empresa"]],
              ["PROPOSTA", ["Casamento", "Pub da Praça"]],
              ["GANHOU", ["Festival de verão"]],
            ] as const
          ).map(([step, cards]) => (
            <div key={step} className="min-w-0 rounded-md bg-surface-sunken p-2">
              <p className="mb-2 font-medium text-fg-muted">{DEAL_STEP_LABELS[step]}</p>
              <ul className="flex flex-col gap-1.5">
                {cards.map((c) => (
                  <li key={c} className="break-words rounded border border-line bg-surface px-2 py-1.5 text-fg">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </>
    );
  }
  // Palcos de verdade, só com nome, tipo e cidade: o contato é do Pro.
  const [stages, total] = await Promise.all([
    prisma.stage.findMany({
      where: { status: "PUBLISHED", verifiedAt: { not: null } },
      orderBy: { verifiedAt: "desc" },
      take: 4,
      select: { name: true, type: true, city: true, state: true },
    }),
    prisma.stage.count({ where: { status: "PUBLISHED" } }),
  ]);
  if (stages.length === 0) return null;
  return (
    <>
      <PreviewTitle>{plural(total, "palco na base", "palcos na base")}</PreviewTitle>
      <PreviewRows
        rows={stages.map((s) => ({
          name: s.name,
          detail: `${STAGE_TYPE_LABELS[s.type]}, ${s.city}/${s.state}`,
          end: (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-fg-muted">
              <LockIcon className="size-3.5" aria-hidden />
              Contato no Pro
            </span>
          ),
        }))}
      />
    </>
  );
}

/** O que a banda já tem neste recurso: continua guardado, e o Financeiro pode ser baixado. */
async function getKept(feature: ProFeature, bandId: string) {
  if (feature === "financeiro") {
    const [entries, splitShows] = await Promise.all([
      prisma.financeEntry.count({ where: { bandId } }),
      prisma.financeEntry.findMany({
        where: { bandId, category: "INTEGRANTES", showId: { not: null } },
        distinct: ["showId"],
        select: { showId: true },
      }),
    ]);
    if (entries === 0) return null;
    const shows = splitShows.length;
    const what = list([
      plural(entries, "lançamento", "lançamentos"),
      ...(shows ? [`a divisão de ${plural(shows, "show", "shows")}`] : []),
    ]);
    const years = await financeYears(bandId, todayDateOnly().getUTCFullYear());
    return {
      title: "Os dados do Financeiro estão guardados",
      text: `${what}. Voltam a funcionar quando a banda assinar.`,
      actions: years.slice(0, 4).map((year) => ({
        href: `/financeiro/exportar?ano=${year}`,
        label: `Planilha de ${year}`,
        download: true,
      })),
    };
  }
  if (feature === "fluxo") {
    const deals = await prisma.deal.count({ where: { bandId } });
    if (deals === 0) return null;
    return {
      title: "As negociações estão guardadas",
      text: `${plural(deals, "negociação", "negociações")} no quadro. Voltam a aparecer quando a banda assinar.`,
      actions: [{ href: "/contatos", label: "Ver contatos", download: false }],
    };
  }
  const added = await prisma.deal.count({ where: { bandId, source: "EXPLORADOR" } });
  if (added === 0) return null;
  return {
    title: "Os palcos que você escolheu estão guardados",
    text: `${plural(added, "palco levado", "palcos levados")} ao Fluxo de contatos. Voltam quando a banda assinar.`,
    actions: [{ href: "/casas", label: "Ver casas", download: false }],
  };
}

/**
 * Recurso do plano Pro aberto por uma banda no Grátis: o que ele faz, como assinar e o que está guardado.
 * Uso, no começo da página: `if (!ctx.plan.isPro) return <ProLocked feature="fluxo" ctx={ctx} />;`
 */
export async function ProLocked({ feature, ctx }: { feature: ProFeature; ctx: BandContext }) {
  const f = FEATURES[feature];
  // Sem acesso pelo perfil, a tela não existe para a pessoa em plano nenhum.
  if (!canAccess(ctx.memberAccess, f.module)) redirect("/inicio");
  const [subscribe, kept, preview] = await Promise.all([
    getSubscribeState(ctx.bandId),
    getKept(feature, ctx.bandId),
    Preview({ feature }),
  ]);

  return (
    <div className={containerClass}>
      <PageHeader title={f.h1} description={f.description} />
      <section
        className={`grid overflow-hidden rounded-lg border border-line bg-surface ${preview ? "lg:grid-cols-2" : ""}`}
      >
        <div className="flex flex-col items-start gap-4 p-5 sm:p-6">
          <Badge>Plano Pro</Badge>
          <h2 className="text-balance text-xl font-semibold text-fg">{f.title}</h2>
          <p className="text-sm text-fg-muted">{f.text}</p>
          <ul className="flex flex-col gap-2 text-sm text-fg">
            {f.points.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <CheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-1 flex flex-wrap items-start gap-3">
            <SubscribeButton isAdmin={ctx.isAdmin} state={subscribe} />
            <ButtonLink href="/banda/plano" variant="secondary">
              Comparar planos
            </ButtonLink>
          </div>
          <p className="text-sm text-fg-muted">{formatCents(PLAN_PRICE.monthlyCents)} por mês para a banda toda.</p>
        </div>
        {preview ? (
          <div className="border-t border-line bg-surface-muted p-5 sm:p-6 lg:border-l lg:border-t-0">{preview}</div>
        ) : null}
      </section>

      {kept ? (
        <section className="mt-4 flex flex-col gap-3 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-fg">{kept.title}</h2>
            <p className="mt-1 text-sm text-fg-muted">{kept.text}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {kept.actions.map((a) =>
              a.download ? (
                <ButtonLink key={a.href} href={a.href} variant="secondary" icon={DownloadIcon} prefetch={false}>
                  {a.label}
                </ButtonLink>
              ) : (
                <ButtonLink key={a.href} href={a.href} variant="secondary">
                  {a.label}
                </ButtonLink>
              ),
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
