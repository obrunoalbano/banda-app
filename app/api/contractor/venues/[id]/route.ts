import { NextResponse } from "next/server";
import { jsonError, parseBody, withContractor } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { contractorVenueSchema } from "@/lib/validations";

type Params = { id: string };

export const PATCH = withContractor<Params>(async (request, { contractorId, params: { id } }) => {
  const parsed = await parseBody(request, contractorVenueSchema);
  if (!parsed.ok) return parsed.response;
  const { count } = await prisma.contractorVenue.updateMany({ where: { id, contractorId }, data: parsed.data });
  if (count === 0) return jsonError(404, "Casa não encontrada");
  return NextResponse.json({ id });
});

/** Os pedidos e shows da casa continuam, com o nome dela guardado. */
export const DELETE = withContractor<Params>(async (_request, { contractorId, params: { id } }) => {
  const venue = await prisma.contractorVenue.findFirst({ where: { id, contractorId }, select: { name: true } });
  if (!venue) return jsonError(404, "Casa não encontrada");
  await prisma.$transaction([
    prisma.contactRequest.updateMany({ where: { venueId: id, contractorId }, data: { venueName: venue.name } }),
    prisma.contractorVenue.deleteMany({ where: { id, contractorId } }),
  ]);
  return NextResponse.json({ ok: true });
});
