import { withContractor } from "@/lib/api";
import { changeOwnPassword } from "@/lib/change-password";
import { prisma } from "@/lib/prisma";

/** Contratante troca a própria senha. */
export const POST = withContractor(async (request, { contractorId }) =>
  changeOwnPassword(request, {
    load: () => prisma.contractor.findUnique({ where: { id: contractorId }, select: { passwordHash: true } }),
    // Trocar a senha também invalida um link de "esqueci minha senha" pendente.
    save: ({ passwordHash, sessionStamp }) =>
      prisma.contractor.update({
        where: { id: contractorId },
        data: { passwordHash, sessionStamp, passwordResetTokenHash: null, passwordResetExpiresAt: null },
      }),
  }),
);
