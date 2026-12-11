import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";

/** "Marcar todas como lidas" (todas as bandas da pessoa). */
export const POST = withUser(async (_request, { userId }) => {
  const { count } = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ count });
});
