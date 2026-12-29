import { EpkPage } from "@/components/epk/EpkPage";
import { getPublicEpk } from "@/lib/epk-query";
import { jsonLdScript } from "@/lib/public-agenda";
import { getPublicBaseUrl } from "@/lib/public-base-url";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const epk = await getPublicEpk((await params).slug);
  if (!epk) return { title: "EPK não encontrado", robots: { index: false } };
  const title = `${epk.band.name} — EPK`;
  const description = epk.tagline ?? `Release, fotos e vídeos de ${epk.band.name}.`;
  const baseUrl = await getPublicBaseUrl();
  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/b/${epk.band.slug}/epk` },
    openGraph: {
      title,
      description,
      type: "website",
      images: epk.cover ? [{ url: new URL(epk.cover.small, baseUrl).toString() }] : undefined,
    },
    twitter: { card: "summary_large_image" },
  };
}

/** EPK público da banda (opt-in em Marketing → EPK profissional). */
export default async function PublicEpkPage({ params }: PageProps) {
  const epk = await getPublicEpk((await params).slug);
  if (!epk) notFound();
  const baseUrl = await getPublicBaseUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    name: epk.band.name,
    url: `${baseUrl}/b/${epk.band.slug}/epk`,
    ...(epk.tagline && { description: epk.tagline }),
    ...(epk.cover && { image: new URL(epk.cover.large, baseUrl).toString() }),
  };
  return (
    <>
      <EpkPage epk={epk} showBrand={epk.showBrand} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
    </>
  );
}
