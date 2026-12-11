"use client";

import type { AccessLevel } from "@/app/generated/prisma/enums";
import { FormActions } from "@/components/FormActions";
import { Alert } from "@/components/ui/Alert";
import { TextField } from "@/components/ui/fields";
import { showToast } from "@/components/ui/Toast";
import { cx, hintClass, labelClass } from "@/components/ui/styles";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import {
  ACCESS_LEVEL_LABELS,
  BAND_MODULES,
  MODULE_DESCRIPTIONS,
  MODULE_LABELS,
  type BandModule,
  type ProfileLevels,
} from "@/lib/permissions";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

export type ProfileFormData = { id: string; name: string } & ProfileLevels;

const LEVELS: AccessLevel[] = ["VIEW", "EDIT"];

const LEVEL_HINTS: Record<AccessLevel, string> = {
  VIEW: "Consulta, sem alterar nada.",
  EDIT: "Cria, altera e remove.",
};

/**
 * Perfil de acesso (só administradores): nome + módulos. Marcar o módulo libera o acesso e mostra
 * Visualizar / Editar; desmarcado = sem acesso (o módulo some do menu de quem tem o perfil).
 */
export function ProfileForm({ mode, profile }: { mode: "create" | "edit"; profile?: ProfileFormData }) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [name, setName] = useState(profile?.name ?? "");
  const [levels, setLevels] = useState<ProfileLevels>({
    administrativo: profile?.administrativo ?? null,
    financeiro: profile?.financeiro ?? null,
    marketing: profile?.marketing ?? null,
    configuracoes: profile?.configuracoes ?? null,
  });
  const setLevel = (module: BandModule, level: AccessLevel | null) => setLevels((l) => ({ ...l, [module]: level }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = await submit<{ id: string }>(
      mode === "create" ? "/api/band/profiles" : `/api/band/profiles/${profile!.id}`,
      mode === "create" ? "POST" : "PATCH",
      { name, ...levels },
      "Não foi possível salvar o perfil.",
    );
    if (!data) return;
    showToast(mode === "create" ? "Perfil criado." : "Alterações salvas.");
    router.push("/banda/perfis");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-6">
      {error ? <Alert>{error}</Alert> : null}
      <TextField
        label="Nome do perfil"
        required
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Ex.: Músico, Produção, Assessoria"
      />

      <fieldset className="flex flex-col gap-3">
        <legend className={`${labelClass} mb-1`}>Módulos</legend>
        <p className={`${hintClass} -mt-1`}>
          Marque os módulos que este perfil pode acessar. Desmarcado, o módulo não aparece para quem tem o perfil.
        </p>
        {BAND_MODULES.map((module) => (
          <ModuleAccessRow
            key={module}
            module={module}
            level={levels[module]}
            onChange={(level) => setLevel(module, level)}
          />
        ))}
      </fieldset>

      <FormActions
        loading={loading}
        submitLabel={mode === "create" ? "Criar perfil" : "Salvar alterações"}
        cancelHref="/banda/perfis"
      />
    </form>
  );
}

function ModuleAccessRow({
  module,
  level,
  onChange,
}: {
  module: BandModule;
  level: AccessLevel | null;
  onChange: (level: AccessLevel | null) => void;
}) {
  const id = useId();
  const enabled = level !== null;
  return (
    <div
      className={cx(
        "rounded-lg border p-4",
        enabled ? "border-line-strong bg-surface" : "border-line bg-surface-muted",
      )}
    >
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={enabled}
          onChange={(e) => onChange(e.target.checked ? "VIEW" : null)}
          aria-describedby={`${id}-hint`}
          className="mt-1 size-4 shrink-0 rounded border-line-strong accent-primary"
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <label htmlFor={id} className={`${labelClass} py-0.5`}>
            {MODULE_LABELS[module]}
          </label>
          <p id={`${id}-hint`} className={hintClass}>
            {MODULE_DESCRIPTIONS[module]}
          </p>
        </div>
      </div>
      {enabled ? (
        <div
          role="radiogroup"
          aria-label={`Acesso ao módulo ${MODULE_LABELS[module]}`}
          className="mt-3 grid gap-2 pl-7 sm:grid-cols-2"
        >
          {LEVELS.map((value) => {
            const checked = level === value;
            return (
              <label
                key={value}
                className={cx(
                  "flex min-h-11 cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2",
                  checked ? "border-primary bg-surface-sunken" : "border-line hover:bg-surface-sunken",
                )}
              >
                <input
                  type="radio"
                  name={`${id}-level`}
                  value={value}
                  checked={checked}
                  onChange={() => onChange(value)}
                  className="mt-1 size-4 shrink-0 accent-primary"
                />
                <span className="flex flex-col">
                  <span className="text-sm font-medium text-fg">{ACCESS_LEVEL_LABELS[value]}</span>
                  <span className={hintClass}>{LEVEL_HINTS[value]}</span>
                </span>
              </label>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
