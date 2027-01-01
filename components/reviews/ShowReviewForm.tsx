"use client";

import { PrivacyLink } from "@/components/legal/LegalLinks";
import { StarsField } from "@/components/reviews/StarsField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/fields";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { REVIEW_LIMITS } from "@/lib/reviews";
import { useState } from "react";

/** Nota e depoimento de quem contratou o show, pelo link da banda. Um envio só. */
export function ShowReviewForm({ token, venueName }: { token: string; venueName: string }) {
  const { submit, loading, error } = useJsonSubmit();
  const [form, setForm] = useState({ stars: null as number | null, quote: "", author: "", role: venueName });
  const [sent, setSent] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const hasQuote = !!form.quote.trim();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (await submit(`/api/reviews/${token}`, "POST", form, "Não foi possível enviar. Tente novamente.")) setSent(true);
  }

  if (sent) {
    return (
      <Alert tone="success" title="Avaliação enviada">
        {hasQuote ? "Obrigado! A banda vai ler seu depoimento e escolher se ele aparece no EPK." : "Obrigado por avaliar."}
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <StarsField
        label="Como foi o show?"
        hint="Sua nota entra na média da banda, que ela pode mostrar na página dela."
        required
        value={form.stars}
        onValueChange={(stars) => set({ stars })}
      />
      <TextAreaField
        label="Depoimento (opcional)"
        rows={4}
        maxLength={REVIEW_LIMITS.quote}
        value={form.quote}
        onChange={(e) => set({ quote: e.target.value })}
        hint="Se a banda escolher mostrar, aparece com seu nome no EPK dela, que é público."
      />
      {hasQuote ? (
        <>
          <TextField
            label="Seu nome"
            required
            autoComplete="name"
            maxLength={REVIEW_LIMITS.author}
            value={form.author}
            onChange={(e) => set({ author: e.target.value })}
          />
          <TextField
            label="Casa ou evento (opcional)"
            maxLength={REVIEW_LIMITS.role}
            value={form.role}
            onChange={(e) => set({ role: e.target.value })}
            hint="Aparece embaixo do seu nome."
          />
        </>
      ) : null}
      <p className="text-sm text-fg-muted">
        Depois de enviar, não dá para alterar. Veja como usamos seus dados na <PrivacyLink />.
      </p>
      {error ? <Alert>{error}</Alert> : null}
      <Button type="submit" loading={loading} disabled={form.stars === null} className="w-full">
        Enviar avaliação
      </Button>
    </form>
  );
}
