import { ShowReviewForm } from "@/components/reviews/ShowReviewForm";
import { Alert } from "@/components/ui/Alert";
import { AuthLayout } from "@/components/ui/AuthLayout";
import { formatDateOnly } from "@/lib/format";
import { findShowToReview } from "@/lib/show-review-query";
import { showHasStarted } from "@/lib/shows";
import type { Metadata } from "next";

// O token vai na URL: sem Referer para links externos e fora dos buscadores.
export const metadata: Metadata = {
  title: "Avaliar show",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type PageProps = { params: Promise<{ token: string }> };

/** PÚBLICO — quem contratou avalia o show pelo link que a banda enviou (sem conta). */
export default async function AvaliarShowPage({ params }: PageProps) {
  const { token } = await params;
  const show = await findShowToReview(token);
  if (!show) {
    return (
      <AuthLayout title="Avaliar show">
        <Alert tone="warning" title="Link inválido">
          O show pode ter sido cancelado ou apagado. Peça o link atual à banda.
        </Alert>
      </AuthLayout>
    );
  }
  const place = show.venue?.name ?? [show.privateCity, show.privateState].filter(Boolean).join("/");
  const description = [`Show de ${formatDateOnly(show.date)}`, place].filter(Boolean).join(", ");
  return (
    <AuthLayout title={show.band.name} description={description}>
      {show.review ? (
        <Alert tone="success" title="Este show já foi avaliado">
          Cada show recebe uma avaliação só.
        </Alert>
      ) : showHasStarted(show) ? (
        <ShowReviewForm token={token} venueName={show.venue?.name ?? ""} />
      ) : (
        <Alert tone="info" title="O show ainda não aconteceu">
          Volte a este link depois do show para avaliar.
        </Alert>
      )}
    </AuthLayout>
  );
}
