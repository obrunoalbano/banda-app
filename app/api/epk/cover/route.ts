import { NextResponse } from "next/server";
import { jsonError, withBand } from "@/lib/api";
import { receiveEpkImage } from "@/lib/epk-image";
import { deleteMedia } from "@/lib/media-storage";
import { prisma } from "@/lib/prisma";

/** Envia ou troca a foto de capa do EPK (corpo = imagem). */
export const POST = withBand(async (request, { bandId }) => {
  const received = await receiveEpkImage(request, bandId, "cover");
  if (!received.ok) return received.response;
  const { path, width, height } = received.image;

  const previous = await prisma.bandEpk.findUnique({ where: { bandId }, select: { coverPath: true } });
  // Foto nova: o ponto escolhido para o celular era da foto antiga.
  const cover = { coverPath: path, coverWidth: width, coverHeight: height, coverFocus: 50 };
  await prisma.bandEpk.upsert({ where: { bandId }, create: { bandId, ...cover }, update: cover });
  if (previous?.coverPath) await deleteMedia(previous.coverPath);
  return NextResponse.json({ ok: true });
}, "marketing");

export const DELETE = withBand(async (_request, { bandId }) => {
  const epk = await prisma.bandEpk.findUnique({ where: { bandId }, select: { coverPath: true, enabled: true } });
  if (epk?.enabled) return jsonError(409, "O EPK está publicado. Troque a foto ou despublique antes de remover.");
  if (epk?.coverPath) {
    await prisma.bandEpk.update({
      where: { bandId },
      data: { coverPath: null, coverWidth: null, coverHeight: null, coverFocus: 50 },
    });
    await deleteMedia(epk.coverPath);
  }
  return NextResponse.json({ ok: true });
}, "marketing");
