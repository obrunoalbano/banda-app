import { ContractorShell } from "@/components/contractor/ContractorShell";
import { LogoutButton } from "@/components/LogoutButton";
import { CONTRACTOR_LOGIN_PAGE } from "@/lib/access";
import { requireContractor } from "@/lib/contractor-query";
import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ContratanteLayout({ children }: { children: React.ReactNode }) {
  const contractor = await requireContractor();
  return (
    <ContractorShell
      name={contractor.name}
      email={contractor.email}
      hasVenues={contractor.venues.length > 0}
      logout={<LogoutButton variant="menu" redirectTo={CONTRACTOR_LOGIN_PAGE} />}
    >
      {children}
    </ContractorShell>
  );
}
