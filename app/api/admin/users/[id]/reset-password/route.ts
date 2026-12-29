import { NextResponse } from "next/server";
import { jsonError, withAdmin } from "@/lib/api";
import { generateTempPassword, passwordChange } from "@/lib/passwords";
import { removePushSubscriptions } from "@/lib/notification-query";
import { prisma } from "@/lib/prisma";

/** Gera nova senha provisória para o usuário (retornada uma única vez; troca obrigatória no acesso) e encerra as sessões abertas. */
export const POST = withAdmin<{ id: string }>(async (_request, { params: { id } }) => {
  const tempPassword = generateTempPassword();
  const { count } = await prisma.user.updateMany({
    where: { id },
    data: {
      ...(await passwordChange(tempPassword)),
      mustChangePassword: true,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
    },
  });
  if (count === 0) return jsonError(404, "Conta não encontrada");
  await removePushSubscriptions(id);
  return NextResponse.json({ tempPassword });
});
