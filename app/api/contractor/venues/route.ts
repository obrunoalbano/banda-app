import { NextResponse } from "next/server";
import { jsonError, parseBody, tooManyRequests, withContractor } from "@/lib/api";
import { CONTRACTOR_LIMITS } from "@/lib/contractor-requests";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { contractorVenueSchema } from "@/lib/validations";

export const POST = withContractor(async (request, { contractorId }) => {
  const parsed = await parseBody(request, contractorVenueSchema);
  if (!parsed.ok) return parsed.response;
  const limited = rateLimit(`contractor-venue:${contractorId}`, RATE_LIMITS.contractorVenue);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds);
  if ((await prisma.contractorVenue.count({ where: { contractorId } })) >= CONTRACTOR_LIMITS.venues) {
    return jsonError(400, `O limite é de ${CONTRACTOR_LIMITS.venues} casas por conta.`);
  }
  const venue = await prisma.contractorVenue.create({
    data: { ...parsed.data, contractorId },
    select: { id: true },
  });
  return NextResponse.json(venue, { status: 201 });
});
