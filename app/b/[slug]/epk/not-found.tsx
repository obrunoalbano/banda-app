import { ButtonLink } from "@/components/ui/Button";
import { PRODUCT_NAME, PRODUCT_SITE_URL } from "@/components/ui/Brand";
import { NotFoundIcon } from "@/components/ui/icons";
import { StatusPage } from "@/components/ui/StatusPage";

export default function PublicEpkNotFound() {
  return (
    <StatusPage
      icon={NotFoundIcon}
      title="EPK não encontrado"
      description="O endereço pode estar errado ou a banda ainda não publicou o EPK."
      actions={<ButtonLink href={PRODUCT_SITE_URL} variant="secondary">Conhecer o {PRODUCT_NAME}</ButtonLink>}
    />
  );
}
