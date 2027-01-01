import { handleResetPassword, validResetToken } from "@/lib/password-reset-routes";
import { prisma } from "@/lib/prisma";

/** PÚBLICO — define a nova senha do contratante com o token do email. O link também prova que o email é dele. */
export function POST(request: Request) {
  return handleResetPassword(request, {
    scope: "contractor-reset-password",
    save: async (tokenHash, data) => {
      const { count } = await prisma.contractor.updateMany({
        where: validResetToken(tokenHash),
        data: { ...data, emailVerifiedAt: new Date(), verifyTokenHash: null, verifyExpiresAt: null },
      });
      return count > 0;
    },
  });
}
