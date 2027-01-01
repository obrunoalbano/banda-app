import { InstallAppToast } from "@/components/InstallAppToast";
import { LoginForm } from "@/components/LoginForm";
import { LoginTypeSwitch } from "@/components/LoginTypeSwitch";
import { AuthLayout } from "@/components/ui/AuthLayout";
import { linkClass } from "@/components/ui/styles";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <AuthLayout
      top={<LoginTypeSwitch current="musico" />}
      title="Entrar como músico"
      description="Gerencie os shows, a agenda e os contatos da sua banda."
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link href="/cadastro" className={linkClass}>
            Criar conta
          </Link>
        </>
      }
    >
      <Suspense
        fallback={
          <p className="text-sm text-fg-subtle" aria-live="polite">
            Carregando…
          </p>
        }
      >
        <LoginForm />
      </Suspense>
      {/* Aviso de instalação (toast): só no celular, sem o app instalado e se não foi fechado há pouco. */}
      <InstallAppToast />
    </AuthLayout>
  );
}
