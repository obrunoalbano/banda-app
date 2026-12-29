import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { isRepertoireLimitReached } from "@/lib/plan-query";
import { REPERTOIRE_LIMIT_ERROR } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { repertoireSchema } from "@/lib/validations";

/** Novo repertório com as músicas na ordem enviada. */
export const POST = withBand(async (request, { bandId, plan }) => {
  const parsed = await parseBody(request, repertoireSchema);
  if (!parsed.ok) return parsed.response;
  if (await isRepertoireLimitReached(bandId, plan)) return jsonError(403, REPERTOIRE_LIMIT_ERROR);
  const { songs, ...data } = parsed.data;
  const repertoire = await prisma.repertoire.create({
    data: {
      ...data,
      bandId,
      songs: { create: songs.map((song, position) => ({ ...song, id: undefined, position })) },
    },
    select: { id: true },
  });
  return NextResponse.json(repertoire, { status: 201 });
}, "administrativo");
