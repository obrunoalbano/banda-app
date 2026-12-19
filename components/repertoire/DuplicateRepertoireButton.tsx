"use client";

import { Button } from "@/components/ui/Button";
import { CopyIcon } from "@/components/ui/icons";
import { showToast } from "@/components/ui/Toast";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Duplica o repertório (listagem de repertórios): cria "<nome> (cópia)" com as mesmas músicas e a
 * mesma ordem, e a lista é recarregada. Sem confirmação: não apaga nada e a cópia pode ser removida.
 */
export function DuplicateRepertoireButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function duplicate() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/repertoires/${id}/duplicate`, { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      setLoading(false);
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Não foi possível duplicar. Tente novamente.");
      return;
    }
    const copy = (await res.json().catch(() => null)) as { name?: string } | null;
    showToast(copy?.name ? `Repertório duplicado: ${copy.name}.` : "Repertório duplicado.");
    router.refresh();
    setLoading(false);
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="ghost"
        icon={CopyIcon}
        loading={loading}
        onClick={() => void duplicate()}
        aria-label={`Duplicar o repertório ${name}`}
      >
        Duplicar
      </Button>
      {error ? (
        <span role="alert" className="max-w-64 text-right text-xs font-medium text-danger-fg">
          {error}
        </span>
      ) : null}
    </span>
  );
}
