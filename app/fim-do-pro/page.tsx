import { PlanEndChoice } from "@/components/plan/PlanEndChoice";
import { LogoutButton } from "@/components/LogoutButton";
import { Brand } from "@/components/ui/Brand";
import { UserMenu } from "@/components/UserMenu";
import { formatDayMonthWeekday } from "@/lib/format";
import { getPlanUsage, getSubscribeState } from "@/lib/plan-query";
import { FREE_LIMITS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { requireBandContext } from "@/lib/session";
import { todayDateOnly } from "@/lib/shows";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Fim do Pro" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}` : items.join("");

/**
 * Aparece uma vez para quem administra a banda, ao abrir o Início depois do último dia do Pro
 * (app/(dashboard)/inicio). Em tela cheia: fica fora do layout com menu. Os números são da própria banda.
 */
export default async function FimDoProPage() {
  const { bandId, bandName, isAdmin, plan, session } = await requireBandContext();
  if (!isAdmin || !plan.choicePending) redirect("/inicio");
  const [usage, subscribe, nextShow, proposals] = await Promise.all([
    getPlanUsage(bandId),
    getSubscribeState(bandId),
    prisma.show.findFirst({
      where: { bandId, date: { gte: todayDateOnly() }, cancelledAt: null, cacheCents: { gt: 0 } },
      orderBy: [{ date: "asc" }, { time: "asc" }],
      select: { date: true, venue: { select: { name: true } } },
    }),
    prisma.deal.count({ where: { bandId, step: "PROPOSTA" } }),
  ]);

  const extraReps = Math.max(0, usage.repertoires.length - FREE_LIMITS.repertoires);
  const extraMessages = Math.max(0, usage.outreach - FREE_LIMITS.outreachMessages);
  const extraVideos = Math.max(0, usage.epkVideos - FREE_LIMITS.epkVideos);
  const epkExtras = [
    usage.epkPhotos && plural(usage.epkPhotos, "foto", "fotos"),
    extraVideos && plural(extraVideos, "vídeo", "vídeos"),
    usage.epkTestimonials && plural(usage.epkTestimonials, "depoimento", "depoimentos"),
  ].filter((t) => typeof t === "string");

  const same = [
    usage.shows || usage.venues
      ? `${plural(usage.shows, "show", "shows")}, ${plural(usage.venues, "casa", "casas")} e os ensaios`
      : "Casas, shows e ensaios sem limite",
    "Todos os usuários e contatos recebidos",
    usage.epkEnabled ? "EPK no ar com capa, release e 1 vídeo" : "EPK com capa, release e 1 vídeo",
  ];
  const stored = [
    usage.entries &&
      `${plural(usage.entries, "lançamento", "lançamentos")}${usage.splitCents ? " e a divisão do cachê" : ""}`,
    usage.deals && `${plural(usage.deals, "negociação", "negociações")} do Fluxo`,
    epkExtras.length > 0 && `${list(epkExtras)} do EPK`,
    extraReps && `A edição de ${extraReps} dos ${usage.repertoires.length} repertórios`,
    extraMessages && plural(extraMessages, "mensagem de Abordagem", "mensagens de Abordagem"),
  ].filter((t) => typeof t === "string");
  const keeps = [
    nextShow
      ? `Divisão do próximo cachê: ${nextShow.venue?.name ?? "evento particular"}, ${formatDayMonthWeekday(nextShow.date)}`
      : "Divisão do cachê, caixa e lançamentos",
    proposals ? `${plural(proposals, "proposta", "propostas")} em aberto no Fluxo` : "Fluxo de contatos",
    "Explorar Palcos com contato das casas",
    "EPK completo, sem a marca banda app",
    "Repertórios sem limite e IA todo dia",
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center border-b border-line bg-canvas px-4 pt-[env(safe-area-inset-top)] md:px-6">
        <Brand href="/inicio" />
        {/* Quem administra outra banda precisa conseguir trocar daqui. */}
        <div className="ml-auto">
          <UserMenu
            name={session.user?.name}
            email={session.user?.email}
            area="band"
            logout={<LogoutButton variant="menu" />}
          />
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:py-12">
        <PlanEndChoice
          bandName={bandName}
          title={plan.source === "teste" ? "O teste do Pro terminou" : "O Pro terminou"}
          same={same}
          stored={stored}
          keeps={keeps}
          repertoires={usage.repertoires}
          subscribe={subscribe}
        />
      </main>
    </div>
  );
}
