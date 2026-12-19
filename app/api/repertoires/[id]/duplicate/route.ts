import { NextResponse } from "next/server";
import { jsonError, withBand } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { repertoireCopyName } from "@/lib/repertoire";

/**
 * Duplica o repertório: novo repertório "<nome> (cópia)" com a mesma descrição e as mesmas músicas,
 * na mesma ordem (músicas novas, com ids próprios). Ensaios, shows e marcações de ensaiada não vão junto.
 */
export const POST = withBand<{ id: string }>(async (_request, { bandId, params: { id } }) => {
  const source = await prisma.repertoire.findFirst({
    where: { id, bandId },
    select: {
      name: true,
      description: true,
      songs: {
        orderBy: { position: "asc" },
        select: {
          position: true,
          title: true,
          artists: true,
          spotifyUrl: true,
          spotifyTrackId: true,
          imageUrl: true,
          durationMs: true,
          notes: true,
        },
      },
    },
  });
  if (!source) return jsonError(404, "Repertório não encontrado");

  const copy = await prisma.repertoire.create({
    data: {
      bandId,
      name: repertoireCopyName(source.name),
      description: source.description,
      songs: { create: source.songs },
    },
    select: { id: true, name: true },
  });
  return NextResponse.json(copy, { status: 201 });
}, "administrativo");
