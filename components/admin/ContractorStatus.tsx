import { Badge } from "@/components/ui/Badge";

export function ContractorStatus({ disabled, verified }: { disabled: boolean; verified: boolean }) {
  if (disabled) return <Badge tone="danger">Desativada</Badge>;
  return verified ? <Badge tone="success">Ativa</Badge> : <Badge tone="warning">Email não confirmado</Badge>;
}
