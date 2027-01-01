import { removePushSubscriptions } from "@/lib/notification-query";
import { handleResetPassword, validResetToken } from "@/lib/password-reset-routes";
import { prisma } from "@/lib/prisma";

/** PÚBLICO — define a nova senha do usuário com o token do email (uso único). */
export function POST(request: Request) {
  return handleResetPassword(request, {
    scope: "reset-password",
    save: async (tokenHash, data) => {
      const owner = await prisma.user.findFirst({
        where: { passwordResetTokenHash: tokenHash },
        select: { id: true },
      });
      // Uma query só: confere token, validade e conta ativa, troca a senha e consome o token.
      const { count } = await prisma.user.updateMany({
        where: validResetToken(tokenHash),
        data: { ...data, mustChangePassword: false },
      });
      if (count && owner) await removePushSubscriptions(owner.id);
      return count > 0;
    },
  });
}
