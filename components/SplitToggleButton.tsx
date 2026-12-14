"use client";

import { Button } from "@/components/ui/Button";
import { showToast } from "@/components/ui/Toast";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Tira o integrante da divisão do cachê deste show ("Não fez o show") ou devolve ("Incluir de novo").
 * Reversível, sem confirmação. Erro (ex.: já tem repasse lançado) aparece abaixo do botão.
 */
export function SplitToggleButton({
  showId,
  lineupMemberId,
  name,
  included,
}: {
  showId: string;
  lineupMemberId: string;
  name: string;
  /** Situação atual: true = está na divisão (o botão tira). */
  included: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/shows/${showId}/split`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineupMemberId, included: !included }),
    }).catch(() => null);
    setLoading(false);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Não foi possível alterar a divisão. Tente novamente.");
      return;
    }
    showToast(included ? `${name} ficou fora da divisão deste show.` : `${name} voltou para a divisão.`);
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="ghost"
        loading={loading}
        onClick={() => void toggle()}
        aria-label={included ? `${name} não fez este show: tirar da divisão` : `Incluir ${name} de novo na divisão`}
      >
        {included ? "Não fez o show" : "Incluir de novo"}
      </Button>
      {error ? (
        <span role="alert" className="max-w-64 text-right text-xs font-medium text-danger-fg">
          {error}
        </span>
      ) : null}
    </span>
  );
}
