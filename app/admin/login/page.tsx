import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { PRODUCT_NAME } from "@/components/ui/Brand";
import { AuthLayout } from "@/components/ui/AuthLayout";
import { requireAdminSession } from "@/lib/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Painel administrativo", robots: { index: false, follow: false } };

/** Login da equipe (superadmin). Contas de banda entram por /login. */
export default async function AdminLoginPage() {
  if (await requireAdminSession()) redirect("/admin");
  return (
    <AuthLayout
      title="Painel administrativo"
      description={`Acesso restrito à equipe do ${PRODUCT_NAME}.`}
    >
      <AdminLoginForm />
    </AuthLayout>
  );
}
