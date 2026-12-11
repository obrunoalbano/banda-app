import { moduleViewersWhere } from "./band-profiles";
import { addDays, showDueDate } from "./finance";
import { paymentOverdue, rehearsalReminder, showReminder } from "./notifications";
import { notifyBand, showNotificationInfo } from "./notify";
import { prisma } from "./prisma";
import { isOccurrence } from "./rehearsals";
import { toDateOnlyString } from "./shows";

/** Cachê que venceu há até N dias entra no aviso (evita avisar de uma vez todo o histórico antigo). */
const OVERDUE_WINDOW_DAYS = 7;

/**
 * Lembretes do dia (cron diário, /api/cron/notificacoes). Idempotente: cada lembrete tem `dedupeKey`
 * por pessoa, então rodar duas vezes no mesmo dia não repete nada.
 * - Show amanhã → integrantes.
 * - Ensaio amanhã → quem confirmou ("Vou") e quem ainda não respondeu (quem disse "Não vou" não recebe).
 * - Cachê que venceu (últimos 7 dias) e não foi marcado como pago → administradores, uma vez por vencimento.
 */
export async function runDailyNotifications(today: Date) {
  const tomorrow = addDays(today, 1);
  const tomorrowKey = toDateOnlyString(tomorrow);
  const activeBand = { disabledAt: null };

  const [shows, rehearsals, overdue] = await Promise.all([
    prisma.show.findMany({
      where: { date: tomorrow, cancelledAt: null, band: activeBand },
      select: { id: true, bandId: true },
    }),
    prisma.rehearsal.findMany({
      where: {
        band: activeBand,
        date: { lte: tomorrow },
        OR: [
          { recurrence: "NONE", date: tomorrow },
          { recurrence: { not: "NONE" }, OR: [{ recurrenceUntil: null }, { recurrenceUntil: { gte: tomorrow } }] },
        ],
      },
      select: {
        id: true,
        bandId: true,
        name: true,
        location: true,
        time: true,
        date: true,
        recurrence: true,
        recurrenceUntil: true,
      },
    }),
    prisma.show.findMany({
      where: {
        band: activeBand,
        paymentStatus: "AGUARDANDO_PAGAMENTO",
        cancelledAt: null,
        cacheCents: { gt: 0 },
        OR: [
          { paymentDueDate: { gte: addDays(today, -OVERDUE_WINDOW_DAYS), lt: today } },
          { paymentDueDate: null, date: { gte: addDays(today, -OVERDUE_WINDOW_DAYS), lt: today } },
        ],
      },
      select: { id: true, bandId: true, cacheCents: true, date: true, paymentDueDate: true },
    }),
  ]);

  let sent = 0;

  for (const show of shows) {
    const info = await showNotificationInfo(show.id);
    if (info)
      sent += await notifyBand(show.bandId, showReminder(info), {
        dedupeKey: `show-reminder:${show.id}:${tomorrowKey}`,
      });
  }

  const rehearsalsTomorrow = rehearsals.filter((r) => isOccurrence(r, tomorrow));
  for (const rehearsal of rehearsalsTomorrow) {
    const [members, answers] = await Promise.all([
      prisma.bandMember.findMany({
        where: { bandId: rehearsal.bandId, userId: { not: null }, ...moduleViewersWhere("administrativo") },
        select: { id: true, userId: true },
      }),
      prisma.rehearsalAttendance.findMany({
        where: { rehearsalId: rehearsal.id, occurrenceDate: tomorrow },
        select: { memberId: true, status: true },
      }),
    ]);
    const status = new Map(answers.map((a) => [a.memberId, a.status]));
    const confirmed = members.filter((m) => status.get(m.id) === "CONFIRMED").map((m) => m.userId!);
    const pending = members.filter((m) => !status.has(m.id)).map((m) => m.userId!);
    const dedupeKey = `rehearsal-reminder:${rehearsal.id}:${tomorrowKey}`;
    const base = { ...rehearsal, date: tomorrow };
    if (confirmed.length) {
      sent += await notifyBand(rehearsal.bandId, rehearsalReminder({ ...base, answered: true }), {
        onlyUserIds: confirmed,
        dedupeKey,
      });
    }
    if (pending.length) {
      sent += await notifyBand(rehearsal.bandId, rehearsalReminder({ ...base, answered: false }), {
        onlyUserIds: pending,
        dedupeKey,
      });
    }
  }

  for (const show of overdue) {
    const info = await showNotificationInfo(show.id);
    if (!info) continue;
    const dueDate = showDueDate(show);
    sent += await notifyBand(
      show.bandId,
      paymentOverdue({ id: show.id, label: info.label, cents: show.cacheCents ?? 0, dueDate }),
      { dedupeKey: `show-overdue:${show.id}:${toDateOnlyString(dueDate)}` },
    );
  }

  return { shows: shows.length, rehearsals: rehearsalsTomorrow.length, overdue: overdue.length, sent };
}
