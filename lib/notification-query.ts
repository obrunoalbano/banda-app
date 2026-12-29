import type { Prisma } from "@/app/generated/prisma/client";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

/**
 * Notificações que a pessoa vê: as dela, de bandas que ela ainda integra e que não foram desativadas
 * (saiu da banda = as notificações daquela banda somem da central, sem apagar).
 */
export function visibleNotificationsWhere(userId: string): Prisma.NotificationWhereInput {
  return { userId, band: { disabledAt: null, members: { some: { userId } } } };
}

export const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  title: true,
  body: true,
  readAt: true,
  createdAt: true,
  band: { select: { name: true } },
} satisfies Prisma.NotificationSelect;

/** Sino do header: não lidas + as mais recentes. */
export async function getNotificationSummary(userId: string, take = 8) {
  const where = visibleNotificationsWhere(userId);
  const [unread, recent] = await Promise.all([
    prisma.notification.count({ where: { ...where, readAt: null } }),
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take, select: NOTIFICATION_SELECT }),
  ]);
  return { unread, recent };
}

/** Cookie (httpOnly) com o id da inscrição de push DESTE navegador: o "Sair" desliga o push do aparelho. */
export const PUSH_COOKIE = "banda_push";

export const pushCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

/** Este navegador tem push ativo para esta conta? */
export async function isPushRegisteredHere(userId: string): Promise<boolean> {
  const id = (await cookies()).get(PUSH_COOKIE)?.value;
  if (!id) return false;
  return (await prisma.pushSubscription.count({ where: { id, userId } })) > 0;
}

/** Ao sair da conta: apaga a inscrição deste navegador (para de receber avisos da conta). */
export async function forgetPushSubscriptionHere(userId: string | null | undefined): Promise<void> {
  const store = await cookies();
  const id = store.get(PUSH_COOKIE)?.value;
  if (!id) return;
  if (userId) await prisma.pushSubscription.deleteMany({ where: { id, userId } }).catch(() => undefined);
  store.delete(PUSH_COOKIE);
}

/**
 * Senha trocada: os aparelhos que perderam a sessão param de receber os avisos da conta.
 * `keepHere` mantém o deste navegador (a própria pessoa trocou a senha e continua conectada nele).
 */
export async function removePushSubscriptions(userId: string, { keepHere = false } = {}): Promise<void> {
  const here = keepHere ? (await cookies()).get(PUSH_COOKIE)?.value : undefined;
  await prisma.pushSubscription
    .deleteMany({ where: { userId, ...(here && { id: { not: here } }) } })
    .catch(() => undefined);
}
