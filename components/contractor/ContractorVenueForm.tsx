"use client";

import { CitySelectFields } from "@/components/CitySelectFields";
import { FormActions } from "@/components/FormActions";
import { Alert } from "@/components/ui/Alert";
import { TextField } from "@/components/ui/fields";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ContractorVenueForm({
  id,
  initial,
}: {
  /** Vazio = casa nova. */
  id?: string;
  initial: { name: string; capacity: number | null; state: string; city: string };
}) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [form, setForm] = useState(initial);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = id ? `/api/contractor/venues/${id}` : "/api/contractor/venues";
    if (!(await submit(url, id ? "PATCH" : "POST", form))) return;
    showToast(id ? "Casa atualizada." : "Casa cadastrada.");
    router.push("/contratante/casas");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-xl flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Nome da casa"
          required
          maxLength={120}
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        <TextField
          label="Capacidade (opcional)"
          inputMode="numeric"
          placeholder="Número de pessoas"
          value={form.capacity ?? ""}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
            set({ capacity: digits ? Number(digits) : null });
          }}
        />
        <CitySelectFields state={form.state} city={form.city} onChange={set} stateLabel="Estado" />
      </div>
      {error ? <Alert>{error}</Alert> : null}
      <FormActions loading={loading} submitLabel="Salvar casa" cancelHref="/contratante/casas" />
    </form>
  );
}
