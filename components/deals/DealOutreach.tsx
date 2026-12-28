"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { SelectField, TextAreaField } from "@/components/ui/fields";
import { AddIcon, WhatsappIcon } from "@/components/ui/icons";
import { fieldList, fillOutreach, pendingFields, whatsappMessageHref, type OutreachValues } from "@/lib/outreach";
import type { OutreachItem } from "@/lib/outreach-query";
import { useState } from "react";

export type DealOutreachData = { messages: OutreachItem[]; band: OutreachValues };

/**
 * Abordagem no painel da negociação: escolher a mensagem, conferir (já com nome e cidade), copiar ou
 * abrir no WhatsApp. `onReady` avisa o painel do texto pronto, que o link do WhatsApp do contato também usa.
 */
export function DealOutreach({
  dealId,
  values,
  outreach,
  waHref,
  canCreate,
  primary,
  onReady,
}: {
  dealId: string;
  /** Nome e cidade da negociação. */
  values: OutreachValues;
  outreach: DealOutreachData;
  waHref: string | null;
  canCreate: boolean;
  /** WhatsApp como ação principal do painel (falso quando já há outra). */
  primary: boolean;
  onReady: (text: string | null) => void;
}) {
  const [selected, setSelected] = useState("");
  const [text, setText] = useState("");
  const pending = pendingFields(text);
  const ready = text.trim() !== "" && pending.length === 0;

  function change(next: string) {
    setText(next);
    onReady(next.trim() && pendingFields(next).length === 0 ? next.trim() : null);
  }

  function choose(id: string) {
    setSelected(id);
    const message = outreach.messages.find((m) => m.id === id);
    change(message ? fillOutreach(message.body, { ...outreach.band, ...values }) : "");
  }

  return (
    <section aria-labelledby={`abordagem-${dealId}`}>
      <h3 id={`abordagem-${dealId}`} className="mb-3 text-sm font-semibold text-fg">
        Abordagem
      </h3>
      {outreach.messages.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-fg-muted">
            Nenhuma mensagem cadastrada. Crie uma para copiar ou abrir direto no WhatsApp da casa.
          </p>
          {canCreate ? (
            <ButtonLink href="/abordagem/nova" variant="secondary" size="sm" icon={AddIcon}>
              Criar abordagem
            </ButtonLink>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <SelectField label="Mensagem" value={selected} onChange={(e) => choose(e.target.value)}>
            <option value="">Escolha uma abordagem</option>
            {outreach.messages.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </SelectField>
          {selected ? (
            <>
              <TextAreaField
                label="Texto para esta negociação"
                rows={9}
                value={text}
                onChange={(e) => change(e.target.value)}
                hint="Ajustes feitos aqui não mudam a abordagem cadastrada."
              />
              {pending.length ? (
                <p role="status" className="text-sm font-medium text-warning-fg">
                  Troque {fieldList(pending)} no texto antes de enviar.
                  {pending.includes("epk") ? " O link do EPK só é preenchido com o EPK publicado." : ""}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {waHref && ready ? (
                  <ButtonLink
                    href={whatsappMessageHref(waHref, text.trim())}
                    variant={primary ? "primary" : "secondary"}
                    icon={WhatsappIcon}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir no WhatsApp
                  </ButtonLink>
                ) : waHref ? (
                  <Button icon={WhatsappIcon} variant={primary ? "primary" : "secondary"} disabled>
                    Abrir no WhatsApp
                  </Button>
                ) : null}
                <CopyButton text={text.trim()} label="Copiar mensagem" variant="secondary" size="md" disabled={!ready} />
              </div>
              <p className="text-xs text-fg-subtle">
                {waHref
                  ? "A conversa abre com o texto escrito; você confere e envia."
                  : "Sem WhatsApp cadastrado. Copie a mensagem e envie por outro canal."}
              </p>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
