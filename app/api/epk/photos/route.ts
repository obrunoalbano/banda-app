import { NextResponse } from "next/server";
import { jsonError, withBand } from "@/lib/api";
import { EPK_LIMITS } from "@/lib/epk";
import { receiveEpkImage } from "@/lib/epk-image";
import { deleteMedia } from "@/lib/media-storage";
import { prisma } from "@/lib/prisma";

const LIMIT_ERROR = `O EPK aceita até ${EPK_LIMITS.photos} fotos. Remova uma para enviar outra.`;

/** Envia uma foto do EPK (corpo = imagem). Entra no fim da galeria. */
export const POST = withBand(async (request, { bandId }) => {
  // Confere antes de processar a imagem; a transação abaixo confere de novo (envios simultâneos).
  if ((await prisma.epkPhoto.count({ where: { bandId } })) >= EPK_LIMITS.photos) return jsonError(409, LIMIT_ERROR);
  const received = await receiveEpkImage(request, bandId, "photo");
  if (!received.ok) return received.response;

  const id = await prisma.$transaction(async (tx) => {
    // O upsert trava a linha do EPK: dois envios ao mesmo tempo não passam do limite nem repetem a posição.
    await tx.bandEpk.upsert({ where: { bandId }, create: { bandId }, update: { updatedAt: new Date() } });
    const { _count, _max } = await tx.epkPhoto.aggregate({
      where: { bandId },
      _count: true,
      _max: { position: true },
    });
    if (_count >= EPK_LIMITS.photos) return null;
    const photo = await tx.epkPhoto.create({
      data: { bandId, ...received.image, position: (_max.position ?? -1) + 1 },
      select: { id: true },
    });
    return photo.id;
  });
  if (!id) {
    await deleteMedia(received.image.path);
    return jsonError(409, LIMIT_ERROR);
  }
  return NextResponse.json({ id }, { status: 201 });
}, "marketing", { pro: "A galeria de fotos do EPK" });
