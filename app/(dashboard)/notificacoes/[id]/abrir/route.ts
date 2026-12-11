import { NextResponse } from "next/server";
import { setActiveBandCookie } from "@/lib/band-access";
import { safeInternalHref } from "@/lib/notifications";
import { visibleNotificationsWhere } from "@/lib/notification-query";
import { prisma } from "@/lib/prisma";
import { requireUserSession } from "@/lib/session";

/**
 * Abre uma notificação (sino, central ou toque no push): marca como lida, troca a banda ativa
 * para a banda da notificação (a pessoa pode estar em outra) e vai para o destino.
 * GET porque é um link (o push abre uma URL); só altera dados da própria pessoa.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireUserSession();
  const base = new URL(request.url);
  if (!session) {
    const login = new URL("/login", base);
    login.searchParams.set("callbackUrl", base.pathname);
    return NextResponse.redirect(login);
  }

  const notification = await prisma.notification.findFirst({
    where: { id, ...visibleNotificationsWhere(session.userId) },
    select: { bandId: true, href: true, readAt: true },
  });
  if (!notification) return NextResponse.redirect(new URL("/notificacoes", base));

  if (!notification.readAt) {
    await prisma.notification.updateMany({ where: { id, userId: session.userId }, data: { readAt: new Date() } });
  }
  const response = NextResponse.redirect(new URL(safeInternalHref(notification.href), base));
  return setActiveBandCookie(response, notification.bandId);
}
