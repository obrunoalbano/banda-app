import { CONTRACTOR_RESET_PAGE } from "@/lib/contractor-account";
import { handleForgotPassword } from "@/lib/password-reset-routes";
import { prisma } from "@/lib/prisma";

/** PÚBLICO — "esqueci minha senha" do contratante. */
export function POST(request: Request) {
  return handleForgotPassword(request, {
    scope: "contractor-forgot-password",
    page: CONTRACTOR_RESET_PAGE,
    find: (email) =>
      prisma.contractor.findUnique({
        where: { email },
        select: { id: true, name: true, email: true, disabledAt: true },
      }),
    saveToken: (id, data) => prisma.contractor.update({ where: { id }, data }),
  });
}
