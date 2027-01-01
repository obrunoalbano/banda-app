import { visibleBandWhere } from "@/lib/contractor-search";
import { prisma } from "@/lib/prisma";
import { requireContractorSession } from "@/lib/session";

/** Logo da banda na busca: só para contratante logado e só de banda que aparece na busca. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!(await requireContractorSession())) return new Response("Não autorizado", { status: 401 });
  const { slug } = await params;
  const logo = await prisma.bandLogo.findFirst({
    where: { band: { slug, ...visibleBandWhere } },
    select: { data: true },
  });
  if (!logo) return new Response("Sem logo", { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: {
      "Content-Type": "image/png",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      // Curto: a banda pode sair da busca.
      "Cache-Control": "private, max-age=3600",
    },
  });
}
