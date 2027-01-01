import { NextResponse } from "next/server";
import { jsonError, parseBody, withContractor } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { parseDateOnly, todayDateOnly } from "@/lib/shows";
import { hireSchema } from "@/lib/validations";

type Params = { id: string };

/** Marca como contratado (entra na agenda) ou altera o que ficou combinado. A banda não é avisada; só fica sabendo se receber uma avaliação. */
export const PATCH = withContractor<Params>(async (request, { contractorId, params: { id } }) => {
  const parsed = await parseBody(request, hireSchema);
  if (!parsed.ok) return parsed.response;
  const { date, startTime, endTime, place, valueCents } = parsed.data;
  const hiredDate = parseDateOnly(date);
  if (!hiredDate) return jsonError(400, "Data inválida");
  const pending = await prisma.contactRequest.findFirst({
    where: { id, contractorId, removedAt: null },
    select: { createdAt: true },
  });
  if (!pending) return jsonError(404, "Pedido não encontrado");
  // O show vem depois do pedido. Sem isso, uma data antiga liberaria a avaliação na hora.
  if (hiredDate < todayDateOnly(pending.createdAt)) {
    return jsonError(400, "A data do show não pode ser antes do dia em que você fez o pedido.");
  }
  const { count } = await prisma.contactRequest.updateMany({
    where: { id, contractorId, removedAt: null },
    data: {
      hiredAt: new Date(),
      hiredDate,
      startTime,
      endTime: endTime ?? null,
      place,
      valueCents: valueCents ?? null,
    },
  });
  if (count === 0) return jsonError(404, "Pedido não encontrado");
  return NextResponse.json({ id });
});

/** Tira da agenda: o pedido volta a ficar em aberto. */
export const DELETE = withContractor<Params>(async (_request, { contractorId, params: { id } }) => {
  const { count } = await prisma.contactRequest.updateMany({
    where: { id, contractorId, hiredAt: { not: null } },
    data: { hiredAt: null, hiredDate: null, startTime: null, endTime: null, place: null, valueCents: null },
  });
  if (count === 0) return jsonError(404, "Show não encontrado");
  return NextResponse.json({ ok: true });
});
