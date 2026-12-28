import { EpkCoverSection } from "@/components/epk/EpkCoverSection";
import { EpkPhotosSection } from "@/components/epk/EpkPhotosSection";
import { EpkPublishPanel } from "@/components/epk/EpkPublishPanel";
import { EpkReleaseSection } from "@/components/epk/EpkReleaseSection";
import { EpkTestimonialsSection } from "@/components/epk/EpkTestimonialsSection";
import { EpkVideosSection } from "@/components/epk/EpkVideosSection";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass } from "@/components/ui/styles";
import { epkPublishBlock, missingEpkSections } from "@/lib/epk";
import { getBandEpk } from "@/lib/epk-query";
import { canAccess } from "@/lib/permissions";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "EPK profissional" };

/** Cadastro do EPK, uma seção por bloco. Quem só visualiza vê a situação, o link e a prévia. */
export default async function EpkEditorPage() {
  const { bandId, access } = await requireBandModule("marketing");
  const canEdit = canAccess(access, "marketing", "edit");
  const [epk, baseUrl] = await Promise.all([getBandEpk(bandId), getPublicBaseUrl()]);
  if (!epk) notFound();
  const summary = {
    tagline: epk.tagline,
    hasCover: !!epk.cover,
    release: epk.release,
    photos: epk.photos.length,
    videos: epk.videos.length,
    testimonials: epk.testimonials.length,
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
          missing={missingEpkSections(summary)}
          canEdit={canEdit}
        />
        {canEdit ? (
          <>
            <EpkCoverSection
              bandName={epk.band.name}
              tagline={epk.tagline}
              cover={epk.cover}
              enabled={epk.enabled}
            />
            <EpkReleaseSection release={epk.release} />
            <EpkVideosSection videos={epk.videos} />
            <EpkPhotosSection photos={epk.photos} />
            <EpkTestimonialsSection testimonials={epk.testimonials} />
          </>
        ) : null}
      </div>
    </div>
  );
}
