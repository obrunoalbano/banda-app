import { ContractorAccountForm } from "@/components/contractor/ContractorAccountForm";
import { AccountLegalNote } from "@/components/legal/LegalLinks";
import { ButtonLink } from "@/components/ui/Button";
import { KeyIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { requireContractor } from "@/lib/contractor-query";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Minha conta" };

export default async function ContratanteContaPage() {
  const { name, phone, state, city, email } = await requireContractor();
  return (
    <div className={containerClass}>
      <PageHeader
        title="Minha conta"
        description="Seus dados e a cidade em que a busca abre."
        actions={
          <ButtonLink href="/contratante/conta/senha" variant="secondary" icon={KeyIcon}>
            Alterar senha
          </ButtonLink>
        }
      />
      <ContractorAccountForm email={email} initial={{ name, phone, state, city }} />
      <AccountLegalNote />
    </div>
  );
}
