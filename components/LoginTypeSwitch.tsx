import { SegmentedLinks } from "@/components/ui/SegmentedLinks";
import { CONTRACTOR_LOGIN_PAGE } from "@/lib/access";

/** Topo das telas de login: músico (app da banda) × contratante (busca de bandas). São contas separadas. */
export function LoginTypeSwitch({ current }: { current: "musico" | "contratante" }) {
  return (
    <SegmentedLinks
      fullWidth
      label="Tipo de conta"
      options={[
        { href: "/login", label: "Músico", current: current === "musico" },
        { href: CONTRACTOR_LOGIN_PAGE, label: "Contratante", current: current === "contratante" },
      ]}
    />
  );
}
