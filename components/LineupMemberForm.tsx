"use client";

import type { CacheShareType, PixKeyType } from "@/app/generated/prisma/enums";
import { FormActions } from "@/components/FormActions";
import { Alert } from "@/components/ui/Alert";
import { CurrencyField, SelectField, TextField } from "@/components/ui/fields";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { maskPhoneBr } from "@/lib/format";
import { bpsToInput, CACHE_SHARE_TYPE_LABELS, parsePercentToBps } from "@/lib/lineup";
import { formatPixKey, maskCpf, normalizePixKey, PIX_KEY_MAX, PIX_KEY_TYPE_LABELS } from "@/lib/pix";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type LineupMemberFormData = {
  id: string;
  name: string;
  instrument: string | null;
  memberId: string | null;
  cacheShareType: CacheShareType | null;
  cachePercentBps: number | null;
  cacheFixedCents: number | null;
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
};

const PIX_PLACEHOLDERS: Record<PixKeyType, string> = {
  CPF: "000.000.000-00",
  TELEFONE: "(11) 98765-4321",
  OUTRO: "email@exemplo.com ou chave aleatória",
};

/** Usuário da banda que pode ser ligado ao integrante (traz o nome). */
export type LineupUserOption = { id: string; name: string; email: string };

const INSTRUMENT_SUGGESTIONS = [
  "Vocal",
  "Backing vocal",
  "Guitarra",
  "Violão",
  "Baixo",
  "Bateria",
  "Percussão",
  "Teclado",
  "Sanfona",
  "Saxofone",
  "Trompete",
  "DJ",
  "Técnico de som",
  "Roadie",
];

/**
 * Integrante da formação (Dados da banda): nome, instrumento/função, usuário do app (opcional — traz o
 * nome), parte do cachê (porcentagem ou valor fixo) e chave Pix. Cachê e Pix só aparecem com acesso
 * ao Financeiro e só são editáveis com Financeiro = Editar (a API também confere).
 */
export function LineupMemberForm({
  mode,
  member,
  users,
  shareAccess,
}: {
  mode: "create" | "edit";
  member?: LineupMemberFormData;
  users: LineupUserOption[];
  shareAccess: "edit" | "view" | "none";
}) {
  const router = useRouter();
  const { submit, loading, error, setError } = useJsonSubmit();
  const [name, setName] = useState(member?.name ?? "");
  const [instrument, setInstrument] = useState(member?.instrument ?? "");
  const [memberId, setMemberId] = useState(member?.memberId ?? "");
  const [shareType, setShareType] = useState<CacheShareType | "">(member?.cacheShareType ?? "");
  const [percent, setPercent] = useState(bpsToInput(member?.cachePercentBps ?? null));
  const [fixedCents, setFixedCents] = useState<number | null>(member?.cacheFixedCents ?? null);
  const [pixType, setPixType] = useState<PixKeyType | "">(member?.pixKeyType ?? "");
  const [pixKey, setPixKey] = useState(
    member?.pixKeyType && member.pixKey ? formatPixKey(member.pixKeyType, member.pixKey) : "",
  );

  function changePixKey(value: string) {
    setPixKey(pixType === "CPF" ? maskCpf(value) : pixType === "TELEFONE" ? maskPhoneBr(value) : value);
  }

  function chooseUser(id: string) {
    const previous = users.find((u) => u.id === memberId);
    setMemberId(id);
    const user = users.find((u) => u.id === id);
    // Traz o nome do usuário se o campo está vazio ou ainda tem o nome do usuário anterior.
    if (user && (!name.trim() || name === previous?.name)) setName(user.name);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    let share = {};
    if (shareAccess === "edit") {
      const bps = shareType === "PERCENT" ? parsePercentToBps(percent) : null;
      if (shareType === "PERCENT" && bps === null) {
        setError("Porcentagem inválida: use um número de 0,01 a 100 (ex.: 12,5).");
        return;
      }
      if (pixType) {
        const key = normalizePixKey(pixType, pixKey);
        if (!key.ok) {
          setError(`Chave Pix: ${key.error}.`);
          return;
        }
      }
      share = {
        cacheShareType: shareType || null,
        cachePercentBps: bps,
        cacheFixedCents: shareType === "FIXED" ? fixedCents : null,
        pixKeyType: pixType || null,
        pixKey: pixType ? pixKey : null,
      };
    }
    const data = await submit<{ id: string }>(
      mode === "create" ? "/api/band/lineup" : `/api/band/lineup/${member!.id}`,
      mode === "create" ? "POST" : "PATCH",
      { name, instrument, memberId: memberId || null, ...share },
      "Não foi possível salvar o integrante.",
    );
    if (!data) return;
    showToast(mode === "create" ? "Integrante adicionado." : "Alterações salvas.");
    router.push("/banda#integrantes");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-4">
      {error ? <Alert>{error}</Alert> : null}

      <SelectField
        label="Usuário do app"
        value={memberId}
        onChange={(e) => chooseUser(e.target.value)}
        hint={
          users.length
            ? "Opcional. Ligue o integrante à conta dele no app para trazer o nome. Nem todo integrante precisa ter acesso."
            : "Nenhum usuário disponível para ligar (Minha banda → Usuários). O integrante pode ser cadastrado sem conta."
        }
      >
        <option value="">Sem usuário (só na formação)</option>
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name} · {u.email}
          </option>
        ))}
      </SelectField>

      <TextField
        label="Nome"
        required
        maxLength={120}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Como o integrante é chamado"
      />

      <TextField
        label="Instrumento ou função"
        maxLength={80}
        list="lineup-instruments"
        value={instrument}
        onChange={(e) => setInstrument(e.target.value)}
        placeholder="Ex.: Guitarra, Vocal, Técnico de som"
      />
      <datalist id="lineup-instruments">
        {INSTRUMENT_SUGGESTIONS.map((i) => (
          <option key={i} value={i} />
        ))}
      </datalist>

      {shareAccess !== "none" ? (
        <fieldset className="flex flex-col gap-4 rounded-lg border border-line p-4" disabled={shareAccess !== "edit"}>
          <legend className="px-1 text-sm font-medium text-fg">Pagamento</legend>
          <SelectField
            label="Como recebe"
            value={shareType}
            onChange={(e) => setShareType(e.target.value as CacheShareType | "")}
            hint={
              shareAccess === "edit"
                ? "Usado para mostrar a divisão do cachê em cada show (não cria lançamentos no Financeiro)."
                : "Só quem edita o Financeiro altera a parte do cachê."
            }
          >
            <option value="">Não definido</option>
            {(Object.keys(CACHE_SHARE_TYPE_LABELS) as CacheShareType[]).map((t) => (
              <option key={t} value={t}>
                {CACHE_SHARE_TYPE_LABELS[t]}
              </option>
            ))}
          </SelectField>
          {shareType === "PERCENT" ? (
            <TextField
              label="Porcentagem do cachê (%)"
              required
              inputMode="decimal"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
              placeholder="Ex.: 20 ou 12,5"
              hint="A soma das porcentagens da formação não pode passar de 100%."
            />
          ) : null}
          {shareType === "FIXED" ? (
            <CurrencyField label="Valor por show" required value={fixedCents} onValueChange={setFixedCents} />
          ) : null}
          <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-[minmax(0,12rem)_1fr]">
            <SelectField
              label="Chave Pix"
              value={pixType}
              onChange={(e) => {
                setPixType(e.target.value as PixKeyType | "");
                setPixKey("");
              }}
            >
              <option value="">Sem chave</option>
              {(Object.keys(PIX_KEY_TYPE_LABELS) as PixKeyType[]).map((t) => (
                <option key={t} value={t}>
                  {t === "OUTRO" ? "Outro" : PIX_KEY_TYPE_LABELS[t]}
                </option>
              ))}
            </SelectField>
            {pixType ? (
              <TextField
                label="Valor da chave"
                required
                maxLength={pixType === "OUTRO" ? PIX_KEY_MAX : 20}
                inputMode={pixType === "OUTRO" ? "email" : "numeric"}
                autoComplete="off"
                value={pixKey}
                onChange={(e) => changePixKey(e.target.value)}
                placeholder={PIX_PLACEHOLDERS[pixType]}
                hint="Usada no “Copiar chave Pix” do repasse no show."
              />
            ) : null}
          </div>
        </fieldset>
      ) : null}

      <FormActions
        loading={loading}
        submitLabel={mode === "create" ? "Adicionar integrante" : "Salvar alterações"}
        cancelHref="/banda#integrantes"
      />
    </form>
  );
}
