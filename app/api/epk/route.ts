import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { epkPublishBlock, isSameSet } from "@/lib/epk";
import { prisma } from "@/lib/prisma";
import { epkUpdateSchema } from "@/lib/validations";

/** Salva uma ou mais seções do EPK (só os campos enviados) e publica/despublica a página. */
export const PATCH = withBand(async (request, { bandId }) => {
  const parsed = await parseBody(request, epkUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const { photoOrder, videos, testimonials, ...data } = parsed.data;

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
      await tx.epkVideo.deleteMany({ where: { bandId } });
      await tx.epkVideo.createMany({ data: videos.map((v, position) => ({ ...v, bandId, position })) });
    }
    if (testimonials) {
      await tx.epkTestimonial.deleteMany({ where: { bandId } });
      await tx.epkTestimonial.createMany({ data: testimonials.map((t, position) => ({ ...t, bandId, position })) });
    }
    return null;
  });
  return error ? jsonError(409, error) : NextResponse.json({ ok: true });
}, "marketing");
