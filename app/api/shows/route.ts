import { after, NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { showCreated } from "@/lib/notifications";
import { notifyBand, showNotificationInfo } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import {
  parseDateOnly,
  parseOptionalDateOnly,
  resolveCancelledAt,
  resolveShowCache,
  resolveShowLocation,
  resolveShowPaidAt,
  resolveShowVisibility,
  todayDateOnly,
} from "@/lib/shows";
import { showCreateSchema } from "@/lib/validations";

export const POST = withBand(async (request, { bandId, userId }) => {
  const parsed = await parseBody(request, showCreateSchema);
  if (!parsed.ok) return parsed.response;
  const {
    date,
    time,
    cacheCents,
    paymentStatus,
    paymentDueDate,
    paidAt,
    isPublic,
    ticketUrl,
    cancelled,
    repertoireId,
    eventName,
    ...locationInput
  } = parsed.data;

  const location = resolveShowLocation(locationInput);

  if (
    repertoireId &&
    !(await prisma.repertoire.findFirst({ where: { id: repertoireId, bandId }, select: { id: true } }))
  ) {
    return jsonError(400, "Repertório inválido");
  }

  let venueCacheCents: number | null | undefined;
  if (location.venueId) {
    const venue = await prisma.venue.findFirst({
      where: { id: location.venueId, bandId },
      select: { valorCacheCents: true },
    });
    if (!venue) return jsonError(400, "Casa de show inválida");
    venueCacheCents = venue.valorCacheCents;
  }

  const dateValue = parseDateOnly(date);
  if (!dateValue) return jsonError(400, "Data inválida");
  const dueDate = parseOptionalDateOnly(paymentDueDate);
  if (!dueDate.ok) return jsonError(400, "Vencimento inválido");
  const paidDate = parseOptionalDateOnly(paidAt);
  if (!paidDate.ok) return jsonError(400, "Data de pagamento inválida");

  const show = await prisma.show.create({
    data: {
      ...location,
      bandId,
      date: dateValue,
      time,
      // Snapshot: se não informado, congela o cachê atual da casa.
      cacheCents: resolveShowCache({
        inputCents: cacheCents,
        currentCents: null,
        venueChanged: true,
        venueCacheCents,
      }),
      ...(paymentStatus && { paymentStatus }),
      paymentDueDate: dueDate.value ?? null,
      paidAt: resolveShowPaidAt({ inputStatus: paymentStatus, inputPaidAt: paidDate.value, today: todayDateOnly() }),
      isPublic: resolveShowVisibility({ inputIsPublic: isPublic, venueId: location.venueId }),
      ticketUrl: ticketUrl ?? null,
      cancelledAt: resolveCancelledAt(cancelled, null),
      repertoireId: repertoireId ?? null,
      eventName: eventName ?? null,
    },
  });

  // Show marcado de hoje em diante (e não cancelado): a banda toda fica sabendo.
  if (!show.cancelledAt && show.date >= todayDateOnly()) {
    after(async () => {
      const info = await showNotificationInfo(show.id);
      if (info) await notifyBand(bandId, showCreated(info), { excludeUserId: userId });
    });
  }
  return NextResponse.json(show, { status: 201 });
}, "administrativo");
