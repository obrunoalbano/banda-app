"use client";

import { CitySelectFields } from "@/components/CitySelectFields";
import { FormActions } from "@/components/FormActions";
import { Alert } from "@/components/ui/Alert";
import { PhoneField, TextField } from "@/components/ui/fields";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ContractorAccountForm({
  email,
  initial,
}: {
  email: string;
  initial: { name: string; phone: string; state: string; city: string };
}) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [ok, setOk] = useState(false);
  const [form, setForm] = useState(initial);
  const set = (patch: Partial<typeof form>) => {
    setOk(false);
    setForm((f) => ({ ...f, ...patch }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!(await submit("/api/contractor/account", "PATCH", form, "Não foi possível salvar."))) return;
    setOk(true);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-xl flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Nome"
          required
          autoComplete="name"
          maxLength={120}
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        <PhoneField
          label="Telefone"
          required
          value={form.phone}
          onValueChange={(phone) => set({ phone })}
          hint="Só a banda para quem você pedir contato vê."
        />
        <TextField
          label="Email"
          className="sm:col-span-2"
          type="email"
          readOnly
          value={email}
          hint="É o email que você confirmou. Ele não pode ser trocado aqui."
        />
        <CitySelectFields state={form.state} city={form.city} onChange={set} stateLabel="Estado" />
      </div>
      <p className="text-xs text-fg-subtle">A busca começa por esta cidade.</p>
      {ok ? <Alert tone="success">Dados atualizados.</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}
      <FormActions loading={loading} submitLabel="Salvar alterações" />
    </form>
  );
}
