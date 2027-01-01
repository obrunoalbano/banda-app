import { ContractorLoginForm } from "@/components/contractor/ContractorLoginForm";
import { LoginTypeSwitch } from "@/components/LoginTypeSwitch";
import { Alert } from "@/components/ui/Alert";
import { AuthLayout } from "@/components/ui/AuthLayout";
import { linkClass } from "@/components/ui/styles";
import { CONTRACTOR_HOME } from "@/lib/access";
import { requireContractorSession } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Entrar como contratante" };

type PageProps = { searchParams: Promise<{ callbackUrl?: string; code?: string; reset?: string }> };

export default async function ContratanteEntrarPage({ searchParams }: PageProps) {
  if (await requireContractorSession()) redirect(CONTRACTOR_HOME);
  const { callbackUrl, code, reset } = await searchParams;
  return (
    <AuthLayout
      top={<LoginTypeSwitch current="contratante" />}
      title="Entrar como contratante"
      description="Busque bandas por cidade e fale direto com elas."
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link href="/contratante/cadastro" className={linkClass}>
            Criar conta de contratante
          </Link>
        </>
      }
    >
      {reset === "1" ? (
        <Alert tone="success" className="mb-4">
          Senha alterada. Entre com a nova senha.
        </Alert>
      ) : code === "disabled_or_expired" ? (
        <Alert className="mb-4">Sua sessão terminou ou a conta foi desativada. Entre novamente.</Alert>
      ) : null}
      <ContractorLoginForm callbackUrl={typeof callbackUrl === "string" ? callbackUrl : ""} />
    </AuthLayout>
  );
}
