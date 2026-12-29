import { AttentionCard } from "@/components/admin/AttentionCard";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Stat } from "@/components/ui/Stat";
import { containerClass, linkClass } from "@/components/ui/styles";
import { subscribersHint, trialHint } from "@/lib/admin-overview";
import { getBandsOverview, getLatestBands, getPlatformStatus } from "@/lib/admin-overview-query";
import { formatDateTimeFull, formatInteger, formatRelative } from "@/lib/format";
import { formatCents } from "@/lib/money";
import { requireAdminId } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Visão geral" };

/** Linha de lista: a linha inteira é o link (alvo de toque confortável), como no Início da banda. */
function Row({ href, title, hint, children }: { href?: string; title: string; hint: React.ReactNode; children: React.ReactNode }) {
  const content = (
    <>
      <span className="min-w-0">
        <span className="block break-words font-medium text-fg">{title}</span>
        <span className="block text-xs text-fg-subtle">{hint}</span>
      </span>
      <span className="shrink-0">{children}</span>
    </>
  );
  const className = "-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm";
  return (
    <li>
      {href ? (
        <Link href={href} className={`${className} hover:bg-surface-muted`}>
          {content}
        </Link>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}

const Value = ({ children }: { children: React.ReactNode }) => (
  <span className="tabular font-semibold text-fg">{children}</span>
);

/** Visão geral da equipe: o que precisa de atenção hoje e os números da plataforma (docs/admin.md §4.1). */
export default async function AdminOverviewPage() {
  await requireAdminId();
  const [{ attention, totals, bands, newBands }, latest, platform] = await Promise.all([
    getBandsOverview(),
    getLatestBands(),
    getPlatformStatus(),
  ]);
  const now = new Date();

  return (
    <div className={containerClass}>
      <PageHeader eyebrow="Painel" title="Visão geral" />

      <AttentionCard items={attention} />

      <section aria-label="Números" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Bandas"
          value={formatInteger(bands)}
          hint={newBands ? `${newBands} ${newBands === 1 ? "nova" : "novas"} em 30 dias` : "Nenhuma nova em 30 dias"}
        />
        <Stat label="Em teste" value={formatInteger(totals.trial)} hint={trialHint(totals)} />
        <Stat label="Assinantes" value={formatInteger(totals.monthly + totals.yearly)} hint={subscribersHint(totals)} />
        <Stat label="Receita por mês" value={formatCents(totals.monthlyRevenueCents)} hint="Estimada, antes das taxas" />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card
          title="Últimas bandas"
          actions={
            <Link href="/admin/usuarios/bandas" className={`${linkClass} text-sm`}>
              Ver todas
            </Link>
          }
        >
          {latest.length ? (
            <ul className="-mb-2 divide-y divide-line border-t border-line">
              {latest.map((band) => (
                <Row
                  key={band.id}
                  href={`/admin/usuarios/bandas/${band.id}`}
                  title={band.name}
                  hint={<span title={formatDateTimeFull(band.createdAt)}>Criada {formatRelative(band.createdAt, now)}</span>}
                >
                  <Badge tone={band.inUse ? "success" : "neutral"}>{band.inUse ? "Já usa" : "Sem uso"}</Badge>
                </Row>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-muted">Nenhuma banda cadastrada ainda.</p>
          )}
        </Card>

        <Card title="Plataforma">
          <ul className="-mb-2 divide-y divide-line border-t border-line">
            <Row title="IA na Abordagem" hint="Gerações de hoje, limite do app">
              <Value>
                {formatInteger(platform.aiToday)} de {formatInteger(platform.aiLimit)}
              </Value>
            </Row>
            <Row
              href="/admin/palcos"
              title="Palcos para reverificar"
              hint={
                platform.toReverifyInFlow
                  ? `${formatInteger(platform.toReverifyInFlow)} no Fluxo de alguma banda`
                  : "Nenhum no Fluxo de alguma banda"
              }
            >
              <Value>{formatInteger(platform.toReverify)}</Value>
            </Row>
            <Row
              href="/admin/usuarios/contas?situacao=provisoria"
              title="Contas que nunca entraram"
              hint="Criadas pela equipe, com senha provisória"
            >
              <Value>{formatInteger(platform.neverSignedIn)}</Value>
            </Row>
          </ul>
        </Card>
      </div>
    </div>
  );
}
