import { ProfileForm } from "@/components/ProfileForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerClass } from "@/components/ui/styles";
import { requireBandAdmin } from "@/lib/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Novo perfil" };

export default async function NovoPerfilPage() {
  const { plan } = await requireBandAdmin("/banda");
  if (!plan.isPro) redirect("/banda/perfis");
  return (
    <div className={containerClass}>
      <PageHeader
        eyebrow="Minha banda"
        title="Novo perfil de acesso"
        back={{ href: "/banda/perfis", label: "Voltar aos perfis" }}
      />
      <ProfileForm mode="create" />
    </div>
  );
}
