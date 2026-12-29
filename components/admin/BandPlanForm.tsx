"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { TextField } from "@/components/ui/fields";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Libera o Pro da banda até uma data, depois que o pagamento foi combinado (docs/planos.md). */
export function BandPlanForm({
  bandId,
  bandName,
  suggested,
  hasSubscription,
  hasRequest,
}: {
  bandId: string;
  bandName: string;
  /** Datas prontas (YYYY-MM-DD), contadas do fim do Pro atual ou de hoje. */
  suggested: { month: string; year: string; initial: string };
  hasSubscription: boolean;
  hasRequest: boolean;
}) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [date, setDate] = useState(suggested.initial);
  const url = `/api/admin/bands/${bandId}/plan`;

  async function send(body: unknown, message: string): Promise<string | null> {
    if (!(await submit(url, "PATCH", body, "Não foi possível alterar o plano."))) return "Não foi possível alterar o plano.";
    showToast(message);
    router.refresh();
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <Alert>{error}</Alert> : null}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send({ proUntil: date }, "Pro liberado.");
        }}
      >
        <TextField label="Pro até" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        <Button type="button" variant="ghost" onClick={() => setDate(suggested.month)}>
          Mais 1 mês
        </Button>
        <Button type="button" variant="ghost" onClick={() => setDate(suggested.year)}>
          Mais 1 ano
        </Button>
        <Button type="submit" loading={loading}>
          Liberar o Pro
        </Button>
      </form>
      {hasRequest || hasSubscription ? (
        <div className="flex flex-wrap gap-3">
          {hasRequest ? (
            <ConfirmButton
              label="Dispensar pedido"
              title="Dispensar o pedido?"
              description={`O pedido da banda "${bandName}" sai da lista. O plano dela não muda, e ela pode pedir de novo.`}
              confirmLabel="Dispensar"
              onConfirm={() => send({ dismissRequest: true }, "Pedido dispensado.")}
            />
          ) : null}
          {hasSubscription ? (
            <ConfirmButton
              label="Tirar o Pro"
              title="Tirar o Pro liberado pela equipe?"
              description={`A liberação da banda "${bandName}" deixa de valer agora. Teste e assinatura no Stripe não mudam, e nada é apagado.`}
              confirmLabel="Tirar o Pro"
              tone="danger"
              onConfirm={() => send({ proUntil: null }, "Liberação removida.")}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
