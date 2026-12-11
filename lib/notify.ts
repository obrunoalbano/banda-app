import { BAND_ROLE_LABELS } from "./band-roles";
import { memberJoined, NOTIFICATION_AUDIENCE, pushPayload, type NotificationContent } from "./notifications";
import { prisma } from "./prisma";
import { sendPush } from "./push";

/**
 * Grava uma notificação para os integrantes da banda (central) e manda o push para os aparelhos
 * deles. Chame dentro de `after()` nas rotas: não atrasa a resposta e falha aqui não desfaz a ação.
 *
 * - Destinatários: integrantes com conta ativa (convite aceito, conta e banda não desativadas);
 *   `admins` = só administradores (ver NOTIFICATION_AUDIENCE). Quem fez a ação (`excludeUserId`) não recebe.
 * - `onlyUserIds`: restringe a um grupo (ex.: lembrete diferente para quem já respondeu).
 * - `dedupeKey`: a mesma chave nunca gera duas notificações para a mesma pessoa (lembretes do cron).
 */
export async function notifyBand(
  bandId: string,
  content: NotificationContent,
  options: { excludeUserId?: string | null; onlyUserIds?: string[]; dedupeKey?: string } = {},
): Promise<number> {
  try {
    const audience = NOTIFICATION_AUDIENCE[content.type];
    const members = await prisma.bandMember.findMany({
      where: {
        bandId,
        userId: { not: null },
        band: { disabledAt: null },
        user: { disabledAt: null },
        ...(audience === "admins" && { role: "ADMIN" }),
      },
      select: { userId: true, band: { select: { name: true } } },
    });
    let userIds = members.flatMap((m) => (m.userId && m.userId !== options.excludeUserId ? [m.userId] : []));
    if (options.onlyUserIds) userIds = userIds.filter((id) => options.onlyUserIds!.includes(id));
    if (!userIds.length) return 0;

    const created = await prisma.notification.createManyAndReturn({
      data: userIds.map((userId) => ({
        userId,
        bandId,
        type: content.type,
        title: content.title,
        body: content.body,
        href: content.href,
        dedupeKey: options.dedupeKey ?? null,
      })),
      // Com dedupeKey: quem já recebeu fica de fora (unique userId+dedupeKey), sem erro.
      skipDuplicates: true,
      select: { id: true, userId: true, title: true, body: true },
    });

    const bandName = members[0]?.band.name;
    await sendPush(created.map((n) => ({ userId: n.userId, message: pushPayload(n, bandName) })));
    return created.length;
  } catch (error) {
    console.error(`[notificações] falha ao notificar (${content.type}, banda ${bandId})`, error);
    return 0;
  }
}

/** Dados do show para os textos (nome da casa ou "Evento particular", cidade). */
export async function showNotificationInfo(showId: string) {
  const show = await prisma.show.findUnique({
    where: { id: showId },
    select: {
      id: true,
      date: true,
      time: true,
      privateCity: true,
      venue: { select: { name: true, city: true } },
    },
  });
  if (!show) return null;
  return {
    id: show.id,
    label: show.venue?.name ?? "Evento particular",
    date: show.date,
    time: show.time,
    city: show.venue?.city ?? show.privateCity,
  };
}

/** Integrante acabou de entrar (convite aceito ou link do grupo): avisa os administradores. */
export async function notifyMemberJoined(bandId: string, userId: string): Promise<void> {
  const member = await prisma.bandMember.findFirst({
    where: { bandId, userId },
    select: { name: true, role: true, user: { select: { name: true } } },
  });
  if (!member) return;
  await notifyBand(
    bandId,
    memberJoined({ name: member.user?.name ?? member.name, roleLabel: BAND_ROLE_LABELS[member.role] }),
    { excludeUserId: userId },
  );
}
