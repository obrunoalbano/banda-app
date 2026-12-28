import { NextResponse } from "next/server";
import { jsonError, withBand } from "@/lib/api";
import { deleteMedia } from "@/lib/media-storage";
import { prisma } from "@/lib/prisma";

export const DELETE = withBand<{ id: string }>(async (_request, { bandId, params: { id } }) => {
  const photo = await prisma.epkPhoto.findFirst({ where: { id, bandId }, select: { path: true } });
  if (!photo) return jsonError(404, "Foto não encontrada");
  await prisma.epkPhoto.deleteMany({ where: { id, bandId } });
  await deleteMedia(photo.path);
  return NextResponse.json({ ok: true });
}, "marketing");
