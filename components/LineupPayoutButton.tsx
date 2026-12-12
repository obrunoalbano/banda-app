"use client";

import { Button } from "@/components/ui/Button";
import { CheckIcon, CopyIcon, SuccessIcon } from "@/components/ui/icons";
import { showToast } from "@/components/ui/Toast";
import { formatCents } from "@/lib/money";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

export type PayoutPix = {
  /** Tipo para exibir (CPF, Telefone, Outro). */
  typeLabel: string;
  /** Chave formatada para leitura. */
  display: string;
  /** O que vai para a área de transferência. */
  copyText: string;
};

/**
 * Repasse do cachê a UM integrante (Divisão do cachê no show): abre uma janela com "Copiar chave Pix"
 * (para pagar no app do banco) e "Registrar pagamento" (lançamento de despesa pago hoje — sai do caixa).
 */
export function LineupPayoutButton({
  showId,
  lineupMemberId,
  name,
  amountCents,
  pix,
}: {
  showId: string;
  lineupMemberId: string;
  name: string;
  amountCents: number;
  pix: PayoutPix | null;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copyPix() {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.copyText);
      setCopied(true);
      showToast("Chave Pix copiada.");
    } catch {
      // Sem permissão de clipboard: a chave continua visível para copiar manualmente.
      setError("Não foi possível copiar. Selecione a chave acima e copie manualmente.");
    }
  }

  async function registerPayment() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/shows/${showId}/payouts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineupMemberId }),
    }).catch(() => null);
    setLoading(false);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Não foi possível registrar o pagamento. Tente novamente.");
      return;
    }
    dialogRef.current?.close();
    showToast(`Pagamento de ${name} registrado.`);
    router.refresh();
  }

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setError(null);
          setCopied(false);
          dialogRef.current?.showModal();
        }}
      >
        Registrar repasse
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-line bg-surface p-6 text-left text-fg shadow-xl backdrop:bg-overlay"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          Repasse para {name}
        </h2>
        <p className="mt-1 text-sm text-fg-muted">
          Valor deste show: <span className="tabular font-semibold text-fg">{formatCents(amountCents)}</span>
        </p>

        <div className="mt-4 rounded-md border border-line bg-surface-muted p-4">
          {pix ? (
            <>
              <p className="text-xs font-medium text-fg-muted">Chave Pix · {pix.typeLabel}</p>
              <p className="mt-1 break-all font-mono text-sm text-fg select-all">{pix.display}</p>
            </>
          ) : (
            <p className="text-sm text-fg-muted">
              {name} não tem chave Pix cadastrada. Adicione em Minha banda → Dados da banda → Integrantes.
            </p>
          )}
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-sm font-medium text-danger-fg">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-3">
          {pix ? (
            <Button variant="secondary" icon={copied ? CheckIcon : CopyIcon} onClick={copyPix}>
              {copied ? "Chave copiada" : "Copiar chave Pix"}
            </Button>
          ) : null}
          <Button icon={SuccessIcon} onClick={registerPayment} loading={loading}>
            Registrar pagamento
          </Button>
          <Button variant="ghost" onClick={() => dialogRef.current?.close()}>
            Cancelar
          </Button>
        </div>
        <p className="mt-4 text-xs text-fg-muted">
          Registrar pagamento cria uma despesa paga hoje (Repasse aos integrantes): o valor sai do caixa da banda.
        </p>
      </dialog>
    </>
  );
}
