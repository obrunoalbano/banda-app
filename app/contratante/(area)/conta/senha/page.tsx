import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { requireContractorId } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Alterar senha" };

export default async function ContratanteSenhaPage() {
  await requireContractorId();
  return (
    <div className={containerClass}>
      <PageHeader title="Alterar senha" back={{ href: "/contratante/conta", label: "Voltar a Minha conta" }} />
      <ChangePasswordForm
        endpoint="/api/contractor/account/password"
        forced={false}
        redirectTo="/contratante/conta"
      />
    </div>
  );
}
