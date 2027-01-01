"use client";

import { CitySelectFields } from "@/components/CitySelectFields";
import { PrivacyLink } from "@/components/legal/LegalLinks";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { InfoIcon } from "@/components/ui/icons";
import { cx, linkClass } from "@/components/ui/styles";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { CONTRACTOR_LIMITS, EVENT_TYPES, VENUE_EVENT_TYPE, type EventType } from "@/lib/contractor-requests";
import { CONTRACTOR_REQUESTS } from "@/lib/features";
import Link from "next/link";
import { useState } from "react";

type VenueValues = {
  /** Casa de "Minhas casas" de onde os dados vieram. */
  id: string | null;
  name: string;
  address: string;
  capacity: number | null;
  instagram: string;
};

export type ContactRequestValues = {
  eventDate: string;
  state: string;
  city: string;
  eventType: EventType | "";
  message: string;
  venue: VenueValues;
};

/**
 * "Pedir contato" na página da banda: o formulário público (PublicLeadForm) sem o que já está no cadastro.
 * Nome, email e WhatsApp vão da conta; a cidade vem preenchida e só vira campo se o evento for em outra.
 * O tipo "Casa de show" abre os dados da casa.
 */
export function ContactRequestForm({
  band,
  contact,
  initial,
  reused,
  minDate,
}: {
  band: { slug: string; name: string };
  /** Dados da conta que vão no pedido. */
  contact: { email: string; phone: string };
  initial: ContactRequestValues;
  /** Os dados vieram do último pedido. */
  reused: boolean;
  minDate: string;
}) {
  const { submit, loading, error } = useJsonSubmit();
  const [form, setForm] = useState(initial);
  const [sent, setSent] = useState(false);
  const [changingCity, setChangingCity] = useState(false);
  const set = (patch: Partial<ContactRequestValues>) => setForm((f) => ({ ...f, ...patch }));
  const setVenue = (patch: Partial<VenueValues>) => setForm((f) => ({ ...f, venue: { ...f.venue, ...patch } }));
  const isVenue = form.eventType === VENUE_EVENT_TYPE;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { venue, ...rest } = form;
    const body = { band: band.slug, ...rest, ...(isVenue ? { venue } : {}) };
    if (await submit("/api/contractor/requests", "POST", body, "Não foi possível enviar. Tente novamente.")) {
      setSent(true);
    }
  }

  return (
    <div id="pedir" className="scroll-mt-20">
      <Card title="Pedir contato" description="Conte sobre o evento. A banda responde pelo WhatsApp ou email.">
        {sent ? (
          <div className="flex flex-col gap-4">
            <Alert tone="success" title={`Pedido enviado para ${band.name}`}>
              A banda vai entrar em contato pelo WhatsApp ou email da sua conta.
            </Alert>
            {CONTRACTOR_REQUESTS ? (
              <ButtonLink href="/contratante/pedidos" variant="secondary" className="w-full">
                Ver meus pedidos
              </ButtonLink>
            ) : (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  // Continua preenchido: muda só a data, que é o que costuma mudar.
                  set({ eventDate: "" });
                  setSent(false);
                }}
              >
                Pedir para outra data
              </Button>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {reused ? (
              <p className="flex gap-2 text-xs text-fg-muted">
                <InfoIcon className="size-4 shrink-0" aria-hidden />
                Preenchido com os dados do seu último pedido.
              </p>
            ) : null}
            <TextField
              label="Data do evento"
              type="date"
              required
              min={minDate}
              value={form.eventDate}
              onChange={(e) => set({ eventDate: e.target.value })}
            />
            {changingCity ? (
              <CitySelectFields
                state={form.state}
                city={form.city}
                onChange={set}
                stateLabel="Estado do evento"
                cityLabel="Cidade do evento"
              />
            ) : (
              <div>
                <p className="text-sm font-medium text-fg">Cidade do evento</p>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-fg">
                  {form.city}/{form.state}
                  <button
                    type="button"
                    className={cx(linkClass, "min-h-11 text-sm sm:min-h-0")}
                    onClick={() => setChangingCity(true)}
                  >
                    É em outra cidade
                  </button>
                </p>
              </div>
            )}
            <SelectField
              label="Tipo de evento"
              required
              value={form.eventType}
              onChange={(e) => set({ eventType: e.target.value as EventType })}
            >
              <option value="">Selecione</option>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectField>
            {isVenue ? (
              <fieldset className="rounded-lg border border-line bg-surface-muted p-4">
                <legend className="sr-only">Dados da casa</legend>
                <p aria-hidden className="mb-3 text-sm font-semibold text-fg">
                  Dados da casa
                </p>
                <div className="flex flex-col gap-4">
                  <TextField
                    label="Nome da casa"
                    required
                    maxLength={120}
                    autoComplete="organization"
                    value={form.venue.name}
                    // Outro nome = outra casa: solta a ligação com a cadastrada.
                    onChange={(e) => setVenue({ id: null, name: e.target.value })}
                  />
                  <TextField
                    label="Endereço (opcional)"
                    maxLength={200}
                    placeholder="Rua, número e bairro"
                    value={form.venue.address}
                    onChange={(e) => setVenue({ address: e.target.value })}
                  />
                  <TextField
                    label="Capacidade (opcional)"
                    inputMode="numeric"
                    placeholder="Número de pessoas"
                    value={form.venue.capacity ?? ""}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setVenue({ capacity: digits ? Number(digits) : null });
                    }}
                  />
                  <TextField
                    label="Instagram (opcional)"
                    maxLength={200}
                    placeholder="@suacasa"
                    autoCapitalize="none"
                    value={form.venue.instagram}
                    onChange={(e) => setVenue({ instagram: e.target.value })}
                  />
                </div>
              </fieldset>
            ) : null}
            <TextAreaField
              label="Conte sobre o evento"
              rows={4}
              maxLength={CONTRACTOR_LIMITS.message}
              placeholder="Horário, público, som, duração do show…"
              value={form.message}
              onChange={(e) => set({ message: e.target.value })}
            />
            {error ? <Alert>{error}</Alert> : null}
            <div>
              <Button type="submit" loading={loading} className="w-full">
                {loading ? "Enviando…" : "Pedir contato"}
              </Button>
              <p className="mt-3 break-words text-xs text-fg-subtle">
                Vão junto seu nome, {contact.phone} e {contact.email}, só para esta banda.{" "}
                <Link href="/contratante/conta" className={linkClass}>
                  Alterar meus dados
                </Link>
                . <PrivacyLink>Política de privacidade</PrivacyLink>
              </p>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
