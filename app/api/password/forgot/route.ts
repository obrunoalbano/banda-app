import { PASSWORD_RESET_PAGE } from "@/lib/password-reset";
import { handleForgotPassword } from "@/lib/password-reset-routes";
import { prisma } from "@/lib/prisma";

/**
 * PÚBLICO — "esqueci minha senha" do usuário do app. Responde sempre igual (exista ou não a conta),
 * para não revelar quais emails estão cadastrados.
 */
export function POST(request: Request) {
  return handleForgotPassword(request, {
    scope: "forgot-password",
    page: PASSWORD_RESET_PAGE,
    find: (email) =>
      prisma.user.findUnique({
        where: { email },
        select: { id: true, name: true, email: true, disabledAt: true },
      }),
    saveToken: (id, data) => prisma.user.update({ where: { id }, data }),
  });
}
