"use client";

import type { BandType } from "@/app/generated/prisma/enums";
import { BandTypesField } from "@/components/BandTypesField";
import { CitySelectFields } from "@/components/CitySelectFields";
import { BandCard } from "@/components/contractor/BandCard";
import { FormActions } from "@/components/FormActions";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { CheckboxField, PhoneField, TextField } from "@/components/ui/fields";
import { CheckIcon, NotIncludedIcon } from "@/components/ui/icons";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import type { BandCardData } from "@/lib/contractor-search";
import { useRouter } from "next/navigation";
import { CONTRACTOR_REQUESTS } from "@/lib/features";
import { useState } from "react";

type BandFormProps = {
  initial: {
    name: string;
    types: BandType[];
    state: string;
    city: string;
    responsible: string;
    phone: string;
    contractorSearch: boolean;
    contractorShowPhone: boolean;
  };
  /** Imagem e resumo da prévia ("Como o contratante vê"); o resto acompanha o formulário. */
  preview: BandCardData;
};

/** O que o contratante vê (docs/contratantes.md). Mudou o que sai na busca? Mude aqui também. */
const SHOWN = [
  { icon: CheckIcon, title: "Aparece sempre", text: "Nome, logo, tipo, cidade e telefone da banda" },
  { icon: CheckIcon, title: "Aparece se você publicou", text: "EPK e agenda de shows" },
  {
    icon: NotIncludedIcon,
    title: "Nunca aparece",
    text: "Cachê, financeiro, Pix, casas, contatos, ensaios e integrantes",
  },
];

export function BandForm({ initial, preview }: BandFormProps) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [ok, setOk] = useState(false);
  const [form, setForm] = useState(initial);
  const set = (patch: Partial<typeof form>) => {
    setOk(false);
    setForm((f) => ({ ...f, ...patch }));
  };
  const bandName = form.name.trim() || "Sua banda";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOk(false);
    const data = await submit("/api/band", "PATCH", form, "Não foi possível salvar.");
    if (!data) return;
    setOk(true);
    // Re-renderiza o seletor de banda do menu com o novo nome.
    router.refresh();
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Nome da banda"
              className="sm:col-span-2"
              required
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            <BandTypesField className="sm:col-span-2" value={form.types} onValueChange={(types) => set({ types })} />
            <CitySelectFields state={form.state} city={form.city} onChange={set} stateLabel="Estado" />
            <TextField
              label="Responsável"
              required
              value={form.responsible}
              onChange={(e) => set({ responsible: e.target.value })}
            />
            <PhoneField label="Telefone" required value={form.phone} onValueChange={(phone) => set({ phone })} />
          </div>
        </Card>
        <Card
          title="Busca de contratantes"
          description="Casas, produtoras e pessoas com evento procuram bandas por cidade e chamam pelo WhatsApp."
        >
          <div className="flex flex-col gap-4">
            <CheckboxField
              label="Aparecer na busca"
              hint="O telefone da banda aparece para quem tem conta de contratante, com um botão para chamar no WhatsApp. Você pode sair quando quiser."
              checked={form.contractorSearch}
              onChange={(e) => set({ contractorSearch: e.target.checked })}
            />
            {CONTRACTOR_REQUESTS ? (
              <CheckboxField
                label="Mostrar telefone"
                hint="Desligado, o contratante só fala com você pelo pedido de contato."
                checked={form.contractorShowPhone}
                onChange={(e) => set({ contractorShowPhone: e.target.checked })}
              />
            ) : null}
            <ul className="flex flex-col gap-3 border-t border-line pt-4 text-sm">
              {SHOWN.map(({ icon: ItemIcon, title, text }) => (
                <li key={title} className="flex gap-2.5">
                  <ItemIcon className="mt-0.5 size-4 shrink-0 text-fg-subtle" aria-hidden />
                  <span>
                    <span className="font-medium text-fg">{title}</span>
                    <span className="block text-fg-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        {ok ? <Alert tone="success">Dados atualizados.</Alert> : null}
        {error ? <Alert>{error}</Alert> : null}
        <FormActions loading={loading} submitLabel="Salvar alterações" />
      </form>

      <aside className="flex max-w-sm flex-col gap-3" aria-labelledby="como-o-contratante-ve">
        <h2 id="como-o-contratante-ve" className="text-base font-semibold text-fg">
          Como o contratante vê
        </h2>
        {form.contractorSearch ? (
          <>
            <BandCard
              titleAs="h3"
              band={{ ...preview, name: bandName, state: form.state, city: form.city, types: form.types }}
            />
            {form.contractorShowPhone || !CONTRACTOR_REQUESTS ? (
              <p className="rounded-lg border border-line bg-surface-muted px-3.5 py-3 text-sm text-fg">
                Contato na página da banda: {form.phone || "informe o telefone"}
              </p>
            ) : null}
          </>
        ) : (
          <p className="rounded-lg border border-line bg-surface-muted px-3.5 py-3 text-sm text-fg">
            {bandName} não aparece na busca. Seu EPK e sua agenda continuam no ar pelos links de sempre.
          </p>
        )}
      </aside>
    </div>
  );
}
