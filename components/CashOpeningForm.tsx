"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { CheckboxField, CurrencyField, TextField } from "@/components/ui/fields";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Saldo inicial do caixa: o dinheiro que a banda já tinha e a data dele. Só pagamentos a partir
 * dessa data entram no caixa (evita contar duas vezes o que já estava no saldo).
 */
export function CashOpeningForm({ openingCents, openingDate }: { openingCents: number; openingDate: string | null }) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [open, setOpen] = useState(false);
  const [cents, setCents] = useState<number | null>(Math.abs(openingCents) || null);
  const [negative, setNegative] = useState(openingCents < 0);
  const [date, setDate] = useState(openingDate ?? "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = (cents ?? 0) * (negative ? -1 : 1);
    const ok = await submit(
      "/api/band/cash",
      "PATCH",
      { openingCents: value, openingDate: date },
      "Não foi possível salvar o saldo inicial.",
    );
    if (!ok) return;
    showToast("Saldo inicial salvo.");
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {openingCents || openingDate ? "Alterar saldo inicial" : "Informar saldo inicial"}
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4 border-t border-line pt-4">
      {error ? <Alert>{error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <CurrencyField
          label="Saldo inicial"
          value={cents}
          onValueChange={setCents}
          hint="Quanto a banda tinha em caixa nessa data."
        />
        <TextField
          label="Data do saldo"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          hint="Pagamentos antes dela não entram no caixa. Vazio = todos."
        />
      </div>
      <CheckboxField
        label="Saldo negativo (a banda estava devendo)"
        checked={negative}
        onChange={(e) => setNegative(e.target.checked)}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={loading} size="sm">
          {loading ? "Salvando…" : "Salvar saldo inicial"}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
