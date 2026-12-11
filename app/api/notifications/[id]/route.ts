import { NextResponse } from "next/server";
import { jsonError, parseBody, withUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { notificationReadSchema } from "@/lib/validations";

/** Marca UMA notificação (da própria pessoa) como lida ou não lida. */
export const PATCH = withUser<{ id: string }>(async (request, { userId, params: { id } }) => {
  const parsed = await parseBody(request, notificationReadSchema);
  if (!parsed.ok) return parsed.response;
  const { count } = await prisma.notification.updateMany({
    where: { id, userId },
    data: { readAt: parsed.data.read ? new Date() : null },
  });
  if (count === 0) return jsonError(404, "Notificação não encontrada");
  return NextResponse.json({ id, read: parsed.data.read });
});
