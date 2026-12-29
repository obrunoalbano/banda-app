"use client";

import type { PlanCycle } from "@/app/generated/prisma/enums";
import { Button } from "@/components/ui/Button";
import { SuccessIcon } from "@/components/ui/icons";
import type { ButtonVariant } from "@/components/ui/styles";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import type { SubscribeState } from "@/lib/billing";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Botão que pede um endereço à API e leva para o Stripe (pagamento ou portal da assinatura). */
function StripeButton({
  url,
  body,
  label,
  fullWidth,
  variant,
}: {
  url: string;
  body: unknown;
  label: string;
  fullWidth?: boolean;
  variant?: ButtonVariant;
}) {
  const { submit, loading, error } = useJsonSubmit();
  const [leaving, setLeaving] = useState(false);

  // Voltar do Stripe pelo botão do navegador pode restaurar a página com o botão ainda carregando.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => e.persisted && setLeaving(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <div className={fullWidth ? "w-full" : undefined}>
      <Button
        variant={variant}
        loading={loading || leaving}
        className={fullWidth ? "w-full" : undefined}
        onClick={async () => {
          const result = await submit<{ url: string }>(url, "POST", body, "Não foi possível abrir o pagamento.");
          if (!result) return;
          setLeaving(true);
          window.location.assign(result.url);
        }}
      >
        {label}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Portal do Stripe: forma de pagamento, recibos e cancelamento. */
export function ManageSubscriptionButton({
  label = "Gerenciar assinatura",
  variant = "secondary",
  fullWidth,
}: {
  label?: string;
  variant?: ButtonVariant;
  fullWidth?: boolean;
}) {
  return <StripeButton url="/api/band/plan/portal" body={{}} label={label} variant={variant} fullWidth={fullWidth} />;
}

/**
 * "Assinar o Pro": abre o pagamento no Stripe. Sem o Stripe configurado, registra o pedido e a equipe
 * combina o pagamento (docs/planos.md §5). Só quem administra a banda assina; os outros veem a quem falar.
 */
export function SubscribeButton({
  isAdmin,
  state,
  cycle = "MENSAL",
  fullWidth,
  label = "Assinar o Pro",
}: {
  isAdmin: boolean;
  state: SubscribeState;
  cycle?: PlanCycle;
  fullWidth?: boolean;
  label?: string;
}) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [sent, setSent] = useState(state.requested);

  if (!isAdmin) {
    return <p className="text-sm text-fg-muted">Para assinar, fale com quem administra a banda no app.</p>;
  }
  if (state.mode === "regularizar") {
    return <ManageSubscriptionButton label="Regularizar pagamento" variant="primary" fullWidth={fullWidth} />;
  }
  if (state.mode === "pagar") {
    return <StripeButton url="/api/band/plan/checkout" body={{ cycle }} label={label} fullWidth={fullWidth} />;
  }
  if (sent) {
    return (
      <p role="status" className="flex items-start gap-2 text-sm text-fg">
        <SuccessIcon className="mt-0.5 size-4 shrink-0 text-success-fg" aria-hidden />
        <span>
          <strong className="font-medium">Pedido enviado.</strong> A equipe vai falar com você pelo telefone ou email para
          combinar o pagamento e liberar o Pro.
        </span>
      </p>
    );
  }
  return (
    <div className={fullWidth ? "w-full" : undefined}>
      <Button
        loading={loading}
        className={fullWidth ? "w-full" : undefined}
        onClick={async () => {
          if (!(await submit("/api/band/plan/request", "POST", { cycle }, "Não foi possível enviar o pedido."))) return;
          setSent(true);
          router.refresh();
        }}
      >
        {label}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}
