import { NextResponse, after } from "next/server";
import { jsonError, parseBody, tooManyRequests, withContractor } from "@/lib/api";
import { capitalize, CONTRACTOR_LEAD_SOURCE } from "@/lib/contractor-requests";
import { visibleBandWhere } from "@/lib/contractor-search";
import { formatDateOnlyWeekday } from "@/lib/format";
import { leadReceived } from "@/lib/notifications";
import { notifyBand } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { parseDateOnly, todayDateOnly } from "@/lib/shows";
import { contactRequestSchema, contactRequestsRemoveSchema } from "@/lib/validations";

/** Pedir contato: grava o pedido na conta e uma cópia em Contatos da banda, que é avisada. */
export const POST = withContractor(async (request, { contractorId }) => {
  const parsed = await parseBody(request, contactRequestSchema);
  if (!parsed.ok) return parsed.response;
  const { band: slug, state, city, eventType, message, venue } = parsed.data;
  const venueId = venue?.id ?? null;

  const eventDate = parseDateOnly(parsed.data.eventDate);
  if (!eventDate) return jsonError(400, "Data inválida");
  if (eventDate < todayDateOnly()) return jsonError(400, "Escolha uma data a partir de hoje.");

  const [band, contractor, savedVenue] = await Promise.all([
    prisma.band.findFirst({ where: { slug, ...visibleBandWhere }, select: { id: true, name: true } }),
    prisma.contractor.findUnique({
      where: { id: contractorId },
      select: { name: true, email: true, phone: true },
    }),
    venueId
      ? prisma.contractorVenue.findFirst({
          where: { id: venueId, contractorId },
          select: { id: true },
        })
      : null,
  ]);
  if (!band) return jsonError(404, "Esta banda não está mais na busca.");
  if (!contractor) return jsonError(401, "Não autorizado");
  if (venueId && !savedVenue) return jsonError(400, "Casa não encontrada");
  const venueData = {
    venueName: venue?.name ?? null,
    venueAddress: venue?.address ?? null,
    venueCapacity: venue?.capacity ?? null,
    venueInstagram: venue?.instagram ?? null,
  };

  const repeated = await prisma.contactRequest.findFirst({
    where: { contractorId, bandId: band.id, eventDate, venueName: venueData.venueName, removedAt: null },
    select: { id: true },
  });
  if (repeated) return jsonError(409, "Você já pediu contato a esta banda para esta data.");

  for (const [key, limit] of [
    [`contact-request:${contractorId}`, RATE_LIMITS.contactRequest],
    [`contact-request:${contractorId}:${band.id}`, RATE_LIMITS.contactRequestBand],
  ] as const) {
    const limited = rateLimit(key, limit);
    if (!limited.ok) return tooManyRequests(limited.retryAfterSeconds, "Muitos pedidos em pouco tempo. Tente mais tarde.");
  }

  const lead = await prisma.lead.create({
    data: {
      bandId: band.id,
      fromContractor: true,
      source: CONTRACTOR_LEAD_SOURCE,
      name: contractor.name,
      email: contractor.email,
      whatsapp: contractor.phone,
      eventDate: capitalize(formatDateOnlyWeekday(eventDate)),
      eventType,
      city,
      state,
      ...venueData,
      eventDescription: message,
      contactRequest: {
        create: {
          contractorId,
          bandId: band.id,
          bandName: band.name,
          venueId,
          ...venueData,
          eventDate,
          eventType,
          state,
          city,
          message: message ?? "",
        },
      },
    },
    select: { id: true, name: true, eventType: true, city: true },
  });
  after(() => notifyBand(band.id, leadReceived(lead)));
  return NextResponse.json({ ok: true }, { status: 201 });
});

/** Tira pedidos da lista (ou desfaz). O contato da banda não muda e ela não é avisada. */
export const PATCH = withContractor(async (request, { contractorId }) => {
  const parsed = await parseBody(request, contactRequestsRemoveSchema);
  if (!parsed.ok) return parsed.response;
  const { ids, removed } = parsed.data;
  const { count } = await prisma.contactRequest.updateMany({
    // Contratado não sai da lista: está na agenda.
    where: { id: { in: ids }, contractorId, hiredAt: null },
    data: { removedAt: removed ? new Date() : null },
  });
  if (count === 0) return jsonError(404, "Pedido não encontrado");
  return NextResponse.json({ count });
});
