import { ConfirmEmailForm } from "@/components/contractor/ConfirmEmailForm";
import { Alert } from "@/components/ui/Alert";
import { AuthLayout } from "@/components/ui/AuthLayout";
import { ButtonLink } from "@/components/ui/Button";
import { VERIFY_TTL_LABEL } from "@/lib/contractor-account";
import { hashPasswordResetToken } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";

// O token vai na URL: sem Referer para links externos da página.
export const metadata: Metadata = { title: "Confirmar email", referrer: "no-referrer" };

async function findByToken(token: string) {
  if (!token || token.length > 200) return null;
  return prisma.contractor.findFirst({
    where: { verifyTokenHash: hashPasswordResetToken(token), verifyExpiresAt: { gt: new Date() }, disabledAt: null },
    select: { email: true },
  });
}

export default async function ConfirmarEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const raw = (await searchParams).token;
  const token = typeof raw === "string" ? raw.trim() : "";
  const contractor = await findByToken(token);
  return (
    <AuthLayout
      title="Confirme seu email"
      description={contractor ? `Falta um toque para entrar e buscar bandas com ${contractor.email}.` : undefined}
    >
      {contractor ? (
        <ConfirmEmailForm token={token} />
      ) : (
        <div className="flex flex-col gap-4">
          <Alert tone="warning" title="Link inválido, usado ou expirado">
            O link vale por {VERIFY_TTL_LABEL} e só pode ser usado uma vez. Entre com seu email e senha: se ainda faltar
            confirmar, você pede outro link.
          </Alert>
          <ButtonLink href="/contratante/entrar" className="w-full">
            Entrar
          </ButtonLink>
        </div>
      )}
    </AuthLayout>
  );
}
