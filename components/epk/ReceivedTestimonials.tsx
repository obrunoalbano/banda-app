"use client";

import { Alert } from "@/components/ui/Alert";
import { CheckboxField } from "@/components/ui/fields";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export type ReceivedTestimonial = {
  id: string;
  quote: string;
  author: string;
  role: string | null;
  /** Aparece no EPK. */
  shown: boolean;
  /** Versão do texto (ISO): a escolha vale só para ela. */
  sentAt: string;
};

/**
 * Depoimentos de quem contratou, todos, com a opção de mostrar ou não no EPK (grava na hora).
 * O texto não pode ser alterado. `canShow` desligado (plano Grátis) = só leitura.
 */
export function ReceivedTestimonials({ testimonials, canShow }: { testimonials: ReceivedTestimonial[]; canShow: boolean }) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [busy, setBusy] = useState<string | null>(null);

  // Quem chega pela notificação (#depoimentos) abre a página inteira: a seção só existe depois do carregamento,
  // e o navegador não rola sozinho até ela.
  useEffect(() => {
    if (window.location.hash === "#depoimentos") document.getElementById("depoimentos")?.scrollIntoView();
  }, []);

  async function toggle(t: ReceivedTestimonial, show: boolean) {
    setBusy(t.id);
    const ok = await submit(`/api/epk/reviews/${t.id}`, "PATCH", { show, sentAt: t.sentAt });
    if (ok) {
      showToast(show ? "Depoimento no EPK." : "Depoimento fora do EPK.");
      router.refresh();
    } else setBusy(null);
  }

  return (
    <section aria-labelledby="depoimentos-recebidos">
      <h3 id="depoimentos-recebidos" className="text-sm font-medium text-fg">
        De quem contratou a banda
      </h3>
      {error ? <Alert className="mt-3">{error}</Alert> : null}
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {testimonials.map((t) => (
          <li key={t.id} className="flex flex-col gap-3 py-4">
            <div>
              <p className="max-w-prose whitespace-pre-line break-words text-sm text-fg">“{t.quote}”</p>
              <p className="mt-1 break-words text-sm text-fg-muted">{[t.author, t.role].filter(Boolean).join(", ")}</p>
            </div>
            {canShow ? (
              <ShowToggle
                // A escolha gravada chega com a página atualizada: a chave descarta o valor provisório.
                key={`${t.shown}-${t.sentAt}`}
                testimonial={t}
                disabled={loading}
                pending={busy === t.id && loading}
                onToggle={(show) => void toggle(t, show)}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ShowToggle({
  testimonial,
  disabled,
  pending,
  onToggle,
}: {
  testimonial: ReceivedTestimonial;
  disabled: boolean;
  pending: boolean;
  onToggle: (show: boolean) => void;
}) {
  return (
    <CheckboxField
      label={
        <>
          Mostrar no EPK<span className="sr-only">: depoimento de {testimonial.author}</span>
        </>
      }
      disabled={disabled}
      checked={pending ? !testimonial.shown : testimonial.shown}
      onChange={(e) => onToggle(e.target.checked)}
    />
  );
}
