"use client";

import type { BandType } from "@/app/generated/prisma/enums";
import { BandPlaceFields } from "@/components/BandPlaceFields";
import { BandTypesField } from "@/components/BandTypesField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/fields";
import { AddIcon } from "@/components/ui/icons";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { showToast } from "@/components/ui/Toast";

/** Cria mais uma banda (quem cria é administrador dela) e já passa a usá-la. */
export function CreateBandForm() {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [name, setName] = useState("");
  const [types, setTypes] = useState<BandType[]>([]);
  const [place, setPlace] = useState({ state: "", city: "", contractorSearch: true, bandPhone: "" });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = await submit(
      "/api/bands",
      "POST",
      { name, types, ...place },
      "Não foi possível criar a banda.",
    );
    if (!data) return;
    showToast(`Banda "${name.trim()}" criada. Agora convide quem vai usar o app com você.`);
    router.push("/banda/usuarios");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error ? <Alert>{error}</Alert> : null}
      <TextField
        label="Nome da banda"
        required
        maxLength={120}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <BandTypesField value={types} onValueChange={setTypes} />
      <BandPlaceFields value={place} onValueChange={(patch) => setPlace((p) => ({ ...p, ...patch }))} />
      <Button type="submit" icon={AddIcon} loading={loading} className="sm:self-start">
        Criar banda
      </Button>
    </form>
  );
}
