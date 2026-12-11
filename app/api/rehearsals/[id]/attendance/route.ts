import { after, NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { rehearsalDeclined } from "@/lib/notifications";
import { notifyBand } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { getMemberId } from "@/lib/rehearsal-query";
import { isOccurrence } from "@/lib/rehearsals";
import { parseDateOnly, todayDateOnly } from "@/lib/shows";
import { rehearsalAttendanceSchema } from "@/lib/validations";

/**
 * O PRÓPRIO integrante confirma ou recusa uma ocorrência do ensaio (visualizador também).
 * Só datas válidas da série, de hoje em diante; responder de novo troca a resposta.
 */
export const POST = withBand<{ id: string }>(
  async (request, { bandId, userId, params: { id } }) => {
    const parsed = await parseBody(request, rehearsalAttendanceSchema);
    if (!parsed.ok) return parsed.response;
    const occurrenceDate = parseDateOnly(parsed.data.occurrenceDate);
    if (!occurrenceDate) return jsonError(400, "Data inválida");

    const [rehearsal, memberId] = await Promise.all([
      prisma.rehearsal.findFirst({
        where: { id, bandId },
        select: { name: true, time: true, location: true, date: true, recurrence: true, recurrenceUntil: true },
      }),
      getMemberId(bandId, userId),
    ]);
    if (!rehearsal) return jsonError(404, "Ensaio não encontrado");
    if (!memberId) return jsonError(403, "Só integrantes da banda respondem presença.");
    if (!isOccurrence(rehearsal, occurrenceDate)) return jsonError(400, "Esta data não faz parte do ensaio.");
    if (occurrenceDate < todayDateOnly()) return jsonError(400, "Este ensaio já passou.");

    const { status } = parsed.data;
    const key = { rehearsalId_memberId_occurrenceDate: { rehearsalId: id, memberId, occurrenceDate } };
    const previous = await prisma.rehearsalAttendance.findUnique({ where: key, select: { status: true } });
    await prisma.rehearsalAttendance.upsert({
      where: key,
      create: { rehearsalId: id, memberId, occurrenceDate, status },
      update: { status, respondedAt: new Date() },
    });
    // "Não vou" avisa os administradores (só quando muda para não ir; repetir não avisa de novo).
    if (status === "DECLINED" && previous?.status !== "DECLINED") {
      after(async () => {
        const member = await prisma.bandMember.findUnique({
          where: { id: memberId },
          select: { name: true, user: { select: { name: true } } },
        });
        await notifyBand(
          bandId,
          rehearsalDeclined({
            id,
            name: rehearsal.name,
            date: occurrenceDate,
            time: rehearsal.time,
            memberName: member?.user?.name ?? member?.name ?? "Um integrante",
          }),
          { excludeUserId: userId },
        );
      });
    }
    return NextResponse.json({ status });
  },
  // Responder a própria presença: basta VER o módulo Administrativo (ensaios).
  "administrativo:view",
);
