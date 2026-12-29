import { DashboardShell } from "@/components/DashboardShell";
import { PRODUCT_NAME } from "@/components/ui/Brand";
import { LogoutButton } from "@/components/LogoutButton";
import { getBandsOverview } from "@/lib/admin-overview-query";
import { getSession, requireAdminId } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: `%s · Painel · ${PRODUCT_NAME}`, default: `Painel · ${PRODUCT_NAME}` },
  robots: { index: false, follow: false },
};

/** Painel superadmin (/admin). Acesso controlado em lib/access.ts + requireAdminId. */
export default async function AdminPainelLayout({ children }: { children: React.ReactNode }) {
  await requireAdminId();
  const [session, { attention }] = await Promise.all([getSession(), getBandsOverview()]);
  return (
    <DashboardShell
      variant="admin"
      badges={{ "/admin": attention.length }}
      userName={session?.user?.name}
      userEmail={session?.user?.email}
      logout={<LogoutButton variant="menu" redirectTo="/admin/login" />}
    >
      {children}
    </DashboardShell>
  );
}
