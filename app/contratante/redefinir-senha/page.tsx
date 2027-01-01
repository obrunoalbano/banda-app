import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { Alert } from "@/components/ui/Alert";
import { AuthLayout } from "@/components/ui/AuthLayout";
import { ButtonLink } from "@/components/ui/Button";
import { linkClass } from "@/components/ui/styles";
import { hashPasswordResetToken, PASSWORD_RESET_TTL_LABEL } from "@/lib/password-reset";
import { validResetToken } from "@/lib/password-reset-routes";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import Link from "next/link";

// O token vai na URL: sem Referer para links externos da página.
export const metadata: Metadata = { title: "Criar nova senha", referrer: "no-referrer" };

export default async function ContratanteRedefinirSenhaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const raw = (await searchParams).token;
  const token = typeof raw === "string" ? raw.trim().slice(0, 200) : "";
  const valid =
    !!token &&
    !!(await prisma.contractor.findFirst({
      where: validResetToken(hashPasswordResetToken(token)),
      select: { id: true },
    }));
  return (
    <AuthLayout
      title="Criar nova senha"
      description={valid ? "Escolha uma nova senha para entrar na sua conta." : undefined}
      footer={
        <Link href="/contratante/entrar" className={linkClass}>
          Voltar para o login
        </Link>
      }
    >
      {valid ? (
        <ResetPasswordForm
          token={token}
          endpoint="/api/contractor/password/reset"
          loginHref="/contratante/entrar"
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Alert tone="warning" title="Link inválido ou expirado">
            O link vale por {PASSWORD_RESET_TTL_LABEL} e só pode ser usado uma vez. Peça um novo para continuar.
          </Alert>
          <ButtonLink href="/contratante/esqueci-senha" className="w-full">
            Pedir novo link
          </ButtonLink>
        </div>
      )}
    </AuthLayout>
  );
}
