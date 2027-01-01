import { ContractorVenueForm } from "@/components/contractor/ContractorVenueForm";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { requireContractor } from "@/lib/contractor-query";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Alterar casa" };

export default async function EditarCasaPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ venues }, { id }] = await Promise.all([requireContractor(), params]);
  const venue = venues.find((v) => v.id === id);
  if (!venue) notFound();
  const { name, capacity, state, city } = venue;
  return (
    <div className={containerClass}>
      <PageHeader title={name} back={{ href: "/contratante/casas", label: "Voltar a Minhas casas" }} />
      <ContractorVenueForm id={id} initial={{ name, capacity, state, city }} />
      <DangerZone title="Remover casa" description="Os pedidos e os shows dela continuam na sua conta.">
        <ConfirmDeleteButton
          endpoint={`/api/contractor/venues/${id}`}
          redirectTo="/contratante/casas"
          itemLabel={`a casa "${name}"`}
          successMessage="Casa removida."
        />
      </DangerZone>
    </div>
  );
}
