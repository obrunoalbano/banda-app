"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { CurrencyField, TextField } from "@/components/ui/fields";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useState } from "react";

export type HireValues = { date: string; startTime: string; endTime: string; place: string; valueCents: number | null };

/** "O que ficou combinado": marca como contratado e, na agenda, altera. */
export function HireForm({
  requestId,
  initial,
  submitLabel,
  onDone,
  onCancel,
  extra,
}: {
  requestId: string;
  initial: HireValues;
  submitLabel: string;
  onDone: () => void;
  onCancel: () => void;
  /** Ação à parte (ex.: tirar da agenda). */
  extra?: React.ReactNode;
}) {
  const { submit, loading, error } = useJsonSubmit();
  const [form, setForm] = useState(initial);
  const set = (patch: Partial<HireValues>) => setForm((f) => ({ ...f, ...patch }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (await submit(`/api/contractor/requests/${requestId}/hire`, "PATCH", form)) onDone();
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 rounded-lg border border-line bg-surface-muted p-4">
      <h4 className="text-sm font-semibold text-fg">O que ficou combinado</h4>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <TextField
          label="Data"
          type="date"
          required
          autoFocus
          value={form.date}
          onChange={(e) => set({ date: e.target.value })}
        />
        <TextField
          label="Início"
          type="time"
          required
          value={form.startTime}
          onChange={(e) => set({ startTime: e.target.value })}
        />
        <TextField
          label="Fim (opcional)"
          type="time"
          value={form.endTime}
          onChange={(e) => set({ endTime: e.target.value })}
        />
        <TextField
          label="Local"
          className="sm:col-span-2"
          required
          maxLength={200}
          value={form.place}
          onChange={(e) => set({ place: e.target.value })}
        />
        <CurrencyField
          label="Valor combinado (opcional)"
          hint="Só você vê este valor."
          value={form.valueCents}
          onValueChange={(valueCents) => set({ valueCents })}
        />
      </div>
      {error ? <Alert className="mt-4">{error}</Alert> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        {extra ? <div className="sm:ml-auto">{extra}</div> : null}
      </div>
    </form>
  );
}
