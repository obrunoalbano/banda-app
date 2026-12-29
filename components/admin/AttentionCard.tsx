"use client";

import { Badge } from "@/components/ui/Badge";
import { SuccessIcon } from "@/components/ui/icons";
import { buttonClass, cx, rowLinkClass } from "@/components/ui/styles";
import { ATTENTION_KINDS, ATTENTION_LABELS, type AttentionItem, type AttentionKind } from "@/lib/admin-overview";
import { whatsappHref } from "@/lib/format";
import Link from "next/link";
import { useState } from "react";

/** Bandas que precisam de atenção hoje, com filtro por tipo e atalho para o WhatsApp. */
export function AttentionCard({ items }: { items: AttentionItem[] }) {
  const [selected, setSelected] = useState<AttentionKind | null>(null);
  const filters = ATTENTION_KINDS.map((kind) => ({ kind, count: items.filter((i) => i.kind === kind).length })).filter(
    (f) => f.count > 0,
  );
  // O tipo escolhido pode ter ficado vazio depois de atualizar a página.
  const kind = filters.some((f) => f.kind === selected) ? selected : null;
  const visible = kind ? items.filter((i) => i.kind === kind) : items;

  return (
    <section aria-labelledby="atencao" className="mb-6 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <h2 id="atencao" className="shrink-0 text-base font-semibold text-fg">
          Precisa de atenção
        </h2>
        {filters.length > 1 ? (
          <div role="group" aria-label="Filtrar por tipo" className="-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-1">
            {[{ kind: null, count: items.length }, ...filters].map((f) => (
              <button
                key={f.kind ?? "tudo"}
                type="button"
                aria-pressed={kind === f.kind}
                onClick={() => setSelected(f.kind)}
                className={cx(
                  "h-11 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm sm:h-8",
                  kind === f.kind
                    ? "border-primary bg-primary font-medium text-on-primary"
                    : "border-line-strong text-fg-muted hover:bg-surface-sunken hover:text-fg",
                )}
              >
                {f.kind ? ATTENTION_LABELS[f.kind] : "Tudo"} <span className="tabular">{f.count}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {items.length === 0 ? (
        <div className="flex items-start gap-3 border-t border-line px-4 py-5 text-sm sm:px-5">
          <SuccessIcon className="size-5 shrink-0 text-success-fg" aria-hidden />
          <p className="text-fg-muted">
            <span className="block font-medium text-fg">Nada precisa de você agora.</span>
            Pedidos do Pro, pagamentos atrasados e testes acabando aparecem aqui.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {visible.map((item) => {
            const whatsapp = whatsappHref(item.phone);
            return (
              <li
                key={item.bandId}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:px-5"
              >
                <div className="flex min-h-11 items-center sm:min-h-0">
                  <Badge tone={item.tone}>{item.tag}</Badge>
                </div>
                <div className="col-span-2 row-start-2 min-w-0 text-sm sm:col-span-1 sm:col-start-2 sm:row-start-1">
                  <Link href={`/admin/usuarios/bandas/${item.bandId}`} className={cx(rowLinkClass, "break-words font-medium text-fg")}>
                    {item.name}
                  </Link>
                  <p className="text-fg-muted">{item.text}</p>
                </div>
                {whatsapp ? (
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`WhatsApp de ${item.name}`}
                    className={cx(buttonClass("secondary", "sm"), "max-sm:h-11 sm:col-start-3 sm:row-start-1")}
                  >
                    WhatsApp
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
