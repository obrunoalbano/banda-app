import { Alert } from "@/components/ui/Alert";
import Link from "next/link";

/** Aviso de limite do plano Grátis numa tela que continua funcionando, com o caminho para os planos. */
export function PlanNotice({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Alert tone="info" className={className}>
      {children}{" "}
      <Link href="/banda/plano" className="font-medium underline underline-offset-2 hover:no-underline">
        Ver planos
      </Link>
    </Alert>
  );
}
