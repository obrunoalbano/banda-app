"use client";

import { StarsField } from "@/components/reviews/StarsField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/fields";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { REVIEW_LIMITS } from "@/lib/reviews";
import { useState } from "react";

export type ReviewValues = { stars: number | null; quote: string; role: string };

/** Nota e depoimento sobre uma banda contratada. Os dois são opcionais; salvar vazio apaga a avaliação. */
export function ReviewForm({
  bandId,
  initial,
  saved,
  onDone,
  onCancel,
}: {
  bandId: string;
  initial: ReviewValues;
  /** Já existe avaliação salva (permite salvar tudo vazio, que apaga). */
  saved: boolean;
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const { submit, loading, error } = useJsonSubmit();
  const [form, setForm] = useState(initial);
  const set = (patch: Partial<ReviewValues>) => setForm((f) => ({ ...f, ...patch }));
  const quote = form.quote.trim();
  const empty = form.stars === null && !quote;
  const newText = !!quote && (quote !== initial.quote || form.role.trim() !== initial.role);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!(await submit("/api/contractor/reviews", "PATCH", { bandId, ...form }))) return;
    onDone(empty ? "Avaliação apagada." : newText ? "Avaliação salva. O depoimento foi para a banda." : "Avaliação salva.");
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4 rounded-lg border border-line bg-surface-muted p-4">
      <StarsField
        label="Nota"
        hint="Entra na média que aparece no EPK da banda. Sua nota não aparece com seu nome."
        value={form.stars}
        onValueChange={(stars) => set({ stars })}
      />
      <TextAreaField
        label="Depoimento (opcional)"
        rows={3}
        maxLength={REVIEW_LIMITS.quote}
        value={form.quote}
        onChange={(e) => set({ quote: e.target.value })}
        hint="A banda lê e escolhe se mostra. Se mostrar, aparece com seu nome no EPK, que é público."
      />
      {quote ? (
        <TextField
          label="Casa ou evento (opcional)"
          maxLength={REVIEW_LIMITS.role}
          value={form.role}
          onChange={(e) => set({ role: e.target.value })}
          hint="Aparece embaixo do seu nome."
        />
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={loading} disabled={empty && !saved}>
          Salvar avaliação
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
