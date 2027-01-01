"use client";

import { arrayMove } from "@dnd-kit/sortable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextAreaField, TextField } from "@/components/ui/fields";
import { AddIcon } from "@/components/ui/icons";
import { EPK_LIMITS } from "@/lib/epk";
import type { EpkContent } from "@/lib/epk-query";
import { cx } from "@/components/ui/styles";
import { useEpkSection } from "./epk-hooks";
import { ItemActions, SaveRow } from "./EpkParts";
import { ReceivedTestimonials, type ReceivedTestimonial } from "./ReceivedTestimonials";

type Row = { key: string; quote: string; author: string; role: string };

/** Todos os depoimentos: os de quem contratou (mostrar ou não) e os que a banda escreve. */
export function EpkTestimonialsSection({
  testimonials,
  received,
}: {
  testimonials: EpkContent["testimonials"];
  received: ReceivedTestimonial[];
}) {
  const section = useEpkSection<Row[]>(
    testimonials.map((t) => ({ key: t.id, quote: t.quote, author: t.author, role: t.role ?? "" })),
  );
  const { draft, setDraft } = section;
  const update = (key: string, patch: Partial<Row>) =>
    setDraft((list) => list.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  return (
    <Card title="Depoimentos" description="O que contratantes, produtores e imprensa dizem da banda.">
      {received.length ? <ReceivedTestimonials testimonials={received} canShow /> : null}
      <form
        className={cx("flex flex-col gap-5", received.length > 0 && "mt-8")}
        onSubmit={(e) => {
          e.preventDefault();
          const body = draft.map(({ quote, author, role }) => ({ quote, author, role }));
          void section.save({ testimonials: body }, "Depoimentos salvos.");
        }}
      >
        <div>
          <h3 className="text-sm font-medium text-fg">Escritos pela banda</h3>
          <p className="mt-1 text-sm text-fg-muted">Até {EPK_LIMITS.testimonials}. Todos aparecem no EPK.</p>
        </div>
        {draft.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {draft.map((t, i) => (
              <li key={t.key} className="flex flex-col gap-3 py-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-medium text-fg-muted">Depoimento {i + 1}</h4>
                  <ItemActions
                    name={`depoimento ${i + 1}`}
                    index={i}
                    count={draft.length}
                    onMove={(to) => setDraft((list) => arrayMove(list, i, to))}
                    onRemove={() => setDraft((list) => list.filter((x) => x.key !== t.key))}
                  />
                </div>
                <TextAreaField
                  label="O que a pessoa disse"
                  rows={3}
                  required
                  maxLength={EPK_LIMITS.quote}
                  value={t.quote}
                  onChange={(e) => update(t.key, { quote: e.target.value })}
                  hint="Sem aspas: a página coloca sozinha."
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Nome"
                    required
                    maxLength={120}
                    value={t.author}
                    onChange={(e) => update(t.key, { author: e.target.value })}
                  />
                  <TextField
                    label="Quem é"
                    maxLength={160}
                    placeholder="Casa de show, festival, veículo…"
                    value={t.role}
                    onChange={(e) => update(t.key, { role: e.target.value })}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <div>
          <Button
            variant="secondary"
            icon={AddIcon}
            disabled={draft.length >= EPK_LIMITS.testimonials}
            onClick={() =>
              setDraft((list) => [...list, { key: crypto.randomUUID(), quote: "", author: "", role: "" }])
            }
          >
            Adicionar depoimento
          </Button>
        </div>
        <SaveRow {...section} label="Salvar depoimentos" />
      </form>
    </Card>
  );
}
