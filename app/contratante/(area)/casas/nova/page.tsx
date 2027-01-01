import { ContractorVenueForm } from "@/components/contractor/ContractorVenueForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { requireContractor } from "@/lib/contractor-query";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nova casa" };

export default async function NovaCasaPage() {
  const { state, city } = await requireContractor();
  return (
    <div className={containerClass}>
      <PageHeader title="Nova casa" back={{ href: "/contratante/casas", label: "Voltar a Minhas casas" }} />
      <ContractorVenueForm initial={{ name: "", capacity: null, state, city }} />
    </div>
  );
}
