import { EpkCoverSection } from "@/components/epk/EpkCoverSection";
import { EpkPhotosSection } from "@/components/epk/EpkPhotosSection";
import { EpkPublishPanel } from "@/components/epk/EpkPublishPanel";
import { EpkReleaseSection } from "@/components/epk/EpkReleaseSection";
import { EpkTestimonialsSection } from "@/components/epk/EpkTestimonialsSection";
import { EpkVideosSection } from "@/components/epk/EpkVideosSection";
import { ReceivedTestimonials } from "@/components/epk/ReceivedTestimonials";
import { PlanNotice } from "@/components/plan/PlanNotice";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass } from "@/components/ui/styles";
import { bandTypesText } from "@/lib/band-type";
import { EPK_LIMITS, EPK_SECTION_LABELS, epkPublishBlock, missingEpkSections, PRO_EPK_SECTIONS } from "@/lib/epk";
import { epkForPlan, getBandEpk } from "@/lib/epk-query";
import { canAccess } from "@/lib/permissions";
import { FREE_LIMITS } from "@/lib/plans";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import { listBandTestimonials } from "@/lib/review-query";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "EPK profissional" };

/** Cadastro do EPK, uma seção por bloco. Quem só visualiza vê a situação, o link e a prévia. */
export default async function EpkEditorPage() {
  const { bandId, access, plan } = await requireBandModule("marketing");
  const canEdit = canAccess(access, "marketing", "edit");
  const [full, baseUrl, receivedRows] = await Promise.all([
    getBandEpk(bandId),
    getPublicBaseUrl(),
    listBandTestimonials(bandId),
  ]);
  if (!full) notFound();
  const received = receivedRows.map((t) => ({ ...t, sentAt: t.sentAt.toISOString() }));
  const epk = epkForPlan(full, plan);
  const missingSections = (s: Parameters<typeof missingEpkSections>[0]) =>
    missingEpkSections(s).filter((m) => plan.isPro || !PRO_EPK_SECTIONS.includes(m));
  const stored = [
    [full.photos.length - epk.photos.length, "foto", "fotos"],
    [full.videos.length - epk.videos.length, "vídeo", "vídeos"],
    [full.testimonials.length - epk.testimonials.length, "depoimento", "depoimentos"],
  ] as const;
  const storedText = stored
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`)
    .join(", ");
  const summary = {
    tagline: epk.tagline,
    hasCover: !!epk.cover,
    release: epk.release,
    photos: epk.photos.length,
    videos: epk.videos.length,
    testimonials: epk.testimonials.length + epk.contractorTestimonials.length,
  };

  return (
    <div className={containerNarrowClass}>
      <PageHeader
        title="EPK profissional"
        description={
          canEdit
            ? "Preencha as seções e o app monta a página da banda, pronta para celular e computador."
            : "A página de apresentação da banda para contratantes."
        }
      />
      <div className="flex flex-col gap-6">
        <EpkPublishPanel
          url={`${baseUrl}/b/${epk.band.slug}/epk`}
          enabled={epk.enabled}
          block={epkPublishBlock(summary)}
          missing={missingSections(summary)}
          canEdit={canEdit}
        />
        {canEdit ? (
          <>
            <EpkCoverSection
              bandName={epk.band.name}
              tagline={epk.tagline}
              showBandType={epk.showBandType}
              showRating={epk.showRating}
              typeText={bandTypesText(epk.bandTypes)}
              canEditBand={canAccess(access, "configuracoes", "edit")}
              cover={epk.cover}
              enabled={epk.enabled}
            />
            <EpkReleaseSection release={epk.release} />
            {/* No Grátis, remover o vídeo mostra o próximo que estava guardado: a chave recomeça o rascunho. */}
            <EpkVideosSection
              key={plan.isPro ? "pro" : (epk.videos[0]?.id ?? "vazio")}
              videos={epk.videos}
              max={plan.isPro ? EPK_LIMITS.videos : FREE_LIMITS.epkVideos}
            />
            {plan.isPro ? (
              <>
                <EpkPhotosSection photos={epk.photos} />
                <div id="depoimentos" className="scroll-mt-20">
                  <EpkTestimonialsSection testimonials={epk.testimonials} received={received} />
                </div>
              </>
            ) : (
              <>
                {received.length ? (
                  <div id="depoimentos" className="scroll-mt-20">
                    <Card
                      title={EPK_SECTION_LABELS.depoimentos}
                      description="No Grátis, os depoimentos ficam guardados aqui e não aparecem no EPK."
                    >
                      <ReceivedTestimonials testimonials={received} canShow={false} />
                    </Card>
                  </div>
                ) : null}
                <Card title={`${EPK_SECTION_LABELS.fotos}, mais vídeos e depoimentos`}>
                  <PlanNotice>
                    {storedText
                      ? `Fazem parte do plano Pro. Estão guardados e fora da página: ${storedText}.`
                      : `Fazem parte do plano Pro: até ${EPK_LIMITS.photos} fotos, ${EPK_LIMITS.videos} vídeos e ${EPK_LIMITS.testimonials} depoimentos.`}
                  </PlanNotice>
                </Card>
              </>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
