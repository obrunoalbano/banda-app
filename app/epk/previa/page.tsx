import { EpkPage } from "@/components/epk/EpkPage";
import { ButtonLink } from "@/components/ui/Button";
import { BackIcon } from "@/components/ui/icons";
import { epkForPlan, getBandEpk } from "@/lib/epk-query";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Prévia do EPK", robots: { index: false } };

/** Prévia do EPK (publicado ou não), em tela cheia: fica fora do layout com menu. Exige sessão. */
export default async function EpkPreviewPage() {
  const { bandId, plan } = await requireBandModule("marketing");
  const epk = await getBandEpk(bandId);
  if (!epk) notFound();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <p className="text-sm text-fg-muted">
          {epk.enabled ? "Prévia. O EPK está publicado." : "Prévia. Só quem acessa a banda no app vê esta página."}
        </p>
        <ButtonLink href="/epk" variant="secondary" size="sm" icon={BackIcon}>
          Voltar ao EPK
        </ButtonLink>
      </div>
      <EpkPage epk={epkForPlan(epk, plan)} showBrand={!plan.isPro} />
    </>
  );
}
