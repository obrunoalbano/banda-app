import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { epkPublishBlock, isSameSet } from "@/lib/epk";
import { FREE_LIMITS, proOnlyMessage } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { epkUpdateSchema } from "@/lib/validations";

/** Salva uma ou mais seções do EPK (só os campos enviados) e publica/despublica a página. */
export const PATCH = withBand(async (request, { bandId, plan }) => {
  const parsed = await parseBody(request, epkUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const { photoOrder, videos, testimonials, ...data } = parsed.data;
  if (!plan.isPro) {
    if (photoOrder) return jsonError(403, proOnlyMessage("A galeria de fotos do EPK"));
    if (testimonials) return jsonError(403, proOnlyMessage("A seção de depoimentos do EPK"));
    if (videos && videos.length > FREE_LIMITS.epkVideos) return jsonError(403, proOnlyMessage("Ter mais de um vídeo no EPK"));
  }

  const error = await prisma.$transaction(async (tx) => {
    const epk = await tx.bandEpk.upsert({
      where: { bandId },
      create: { bandId },
      update: {},
      select: { enabled: true, coverPath: true, release: true, photos: { select: { id: true } } },
    });

    // Vale para publicar e para apagar o release de uma página já publicada.
    if (data.enabled ?? epk.enabled) {
      const release = data.release === undefined ? epk.release : data.release;
      const block = epkPublishBlock({ hasCover: !!epk.coverPath, release });
      if (block) return data.enabled ? block : "O EPK está publicado: o release não pode ficar vazio.";
    }
    if (photoOrder && !isSameSet(photoOrder, epk.photos.map((p) => p.id))) {
      return "As fotos mudaram em outra tela. Recarregue a página.";
    }

    await tx.bandEpk.update({ where: { bandId }, data });
    for (const [position, id] of (photoOrder ?? []).entries()) {
      await tx.epkPhoto.updateMany({ where: { id, bandId }, data: { position } });
    }
    if (videos) {
      // No Grátis a tela só mostra o primeiro vídeo: troca esse e guarda os outros para quando assinar.
      const kept = plan.isPro
        ? []
        : await tx.epkVideo.findMany({
            where: { bandId },
            orderBy: { position: "asc" },
            skip: FREE_LIMITS.epkVideos,
            select: { id: true, provider: true, videoId: true },
          });
      const again = kept.filter((k) => videos.some((v) => v.provider === k.provider && v.videoId === k.videoId));
      const keptIds = kept.filter((k) => !again.includes(k)).map((k) => k.id);
      await tx.epkVideo.deleteMany({ where: { bandId, id: { notIn: keptIds } } });
      await tx.epkVideo.createMany({ data: videos.map((v, position) => ({ ...v, bandId, position })) });
      for (const [i, id] of keptIds.entries()) {
        await tx.epkVideo.update({ where: { id }, data: { position: videos.length + i } });
      }
    }
    if (testimonials) {
      await tx.epkTestimonial.deleteMany({ where: { bandId } });
      await tx.epkTestimonial.createMany({ data: testimonials.map((t, position) => ({ ...t, bandId, position })) });
    }
    return null;
  });
  return error ? jsonError(409, error) : NextResponse.json({ ok: true });
}, "marketing");
