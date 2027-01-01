"use client";

import { CitySelectFields } from "@/components/CitySelectFields";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { InfoIcon } from "@/components/ui/icons";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import {
  CONTRACTOR_LIMITS,
  EVENT_TYPES_WITHOUT_VENUE,
  VENUE_EVENT_TYPES,
  type EventType,
} from "@/lib/contractor-requests";
import { useState } from "react";

type Values = {
  /** "" = em outro lugar (ou conta sem casas). */
  venueId: string;
  eventDate: string;
  eventType: EventType | "";
  state: string;
  city: string;
  message: string;
};

export function ContactRequestForm({
  band,
  venues,
  initial,
  reused,
  minDate,
}: {
  band: { slug: string; name: string };
  venues: { id: string; name: string; state: string; city: string }[];
  initial: Values;
  /** Os dados vieram do último pedido. */
  reused: boolean;
  minDate: string;
}) {
  const { submit, loading, error } = useJsonSubmit();
  const [form, setForm] = useState(initial);
  const [sent, setSent] = useState(false);
  const set = (patch: Partial<Values>) => setForm((f) => ({ ...f, ...patch }));
  const types = form.venueId ? VENUE_EVENT_TYPES : EVENT_TYPES_WITHOUT_VENUE;
  const eventType = form.eventType && types.includes(form.eventType) ? form.eventType : "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { venueId, state, city, ...rest } = form;
    const body = { band: band.slug, ...rest, eventType, ...(venueId ? { venueId } : { state, city }) };
    if (await submit("/api/contractor/requests", "POST", body, "Não foi possível enviar.")) setSent(true);
  }

  return (
    <div id="pedir" className="scroll-mt-20">
      <Card title="Pedir contato" description="A banda recebe o pedido com seu nome, email e telefone.">
        {sent ? (
          <div className="flex flex-col gap-4">
            <Alert tone="success" title={`Pedido enviado para ${band.name}`}>
              A banda responde pelo seu WhatsApp ou email.
            </Alert>
            <ButtonLink href="/contratante/pedidos" variant="secondary" className="w-full">
              Ver meus pedidos
            </ButtonLink>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {reused ? (
              <p className="flex gap-2 text-xs text-fg-muted">
                <InfoIcon className="size-4 shrink-0" aria-hidden />
                Preenchido com os dados do seu último pedido.
              </p>
            ) : null}
            {venues.length ? (
              <SelectField
                label="Para qual casa"
                value={form.venueId}
                onChange={(e) => set({ venueId: e.target.value })}
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}, {v.city}/{v.state}
                  </option>
                ))}
                <option value="">Outro lugar</option>
              </SelectField>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Data do evento"
                type="date"
                required
                min={minDate}
                value={form.eventDate}
                onChange={(e) => set({ eventDate: e.target.value })}
              />
              <SelectField
                label="Tipo de evento"
                required
                value={eventType}
                onChange={(e) => set({ eventType: e.target.value as EventType })}
              >
                <option value="">Selecione</option>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectField>
              {form.venueId ? null : (
                <CitySelectFields
                  state={form.state}
                  city={form.city}
                  onChange={set}
                  stateLabel="Estado do evento"
                  cityLabel="Cidade do evento"
                />
              )}
            </div>
            <TextAreaField
              label="Mensagem"
              required
              rows={5}
              maxLength={CONTRACTOR_LIMITS.message}
              placeholder="Tipo de público, horário, som e o que mais a banda precisa saber."
              value={form.message}
              onChange={(e) => set({ message: e.target.value })}
            />
            {error ? <Alert>{error}</Alert> : null}
            <Button type="submit" loading={loading} className="w-full">
              {loading ? "Enviando…" : "Pedir contato"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
