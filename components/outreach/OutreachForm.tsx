"use client";

import { FormActions } from "@/components/FormActions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { AiIcon, TextIcon } from "@/components/ui/icons";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import {
  fillOutreach,
  OUTREACH_FIELD_LABELS,
  OUTREACH_FIELDS,
  OUTREACH_LIMITS,
  OUTREACH_TONE_LABELS,
  OUTREACH_TONES,
  pendingFields,
  starterMessage,
  type OutreachField,
  type OutreachTone,
} from "@/lib/outreach";
import type { OutreachItem } from "@/lib/outreach-query";
import { FREE_LIMITS } from "@/lib/plans";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/** Mensagem de abordagem: escrever, começar do modelo pronto ou gerar com IA; prévia com uma casa de exemplo. */
export function OutreachForm({
  message,
  band,
  aiEnabled,
  aiUsedThisWeek,
}: {
  /** Vazio = nova abordagem. */
  message?: OutreachItem;
  band: { banda: string; epk: string | null };
  aiEnabled: boolean;
  /** Gerações da semana no plano Grátis (`null` = Pro, sem mostrar cota). */
  aiUsedThisWeek: number | null;
}) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const ai = useJsonSubmit();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(message?.name ?? "");
  const [body, setBody] = useState(message?.body ?? "");
  /** Texto trocado pela IA ou pelo modelo, para voltar atrás. */
  const [previous, setPrevious] = useState<string | null>(null);
  const [brief, setBrief] = useState("");
  const [aiUsed, setAiUsed] = useState(aiUsedThisWeek);
  const [tone, setTone] = useState<OutreachTone>("cordial");

  function replaceBody(next: string) {
    setPrevious(body.trim() && body !== next ? body : null);
    setBody(next);
  }

  async function generate() {
    const data = await ai.submit<{ name: string; body: string }>(
      "/api/outreach/generate",
      "POST",
      { tone, brief },
      "Não foi possível gerar a mensagem.",
    );
    if (!data) return;
    setAiUsed((n) => (n === null ? null : n + 1));
    replaceBody(data.body);
    if (!name.trim()) setName(data.name);
  }

  /** Insere o campo onde está o cursor (ou no fim). */
  function insertField(field: OutreachField) {
    const el = bodyRef.current?.querySelector("textarea");
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    const token = `{${field}}`;
    const next = body.slice(0, start) + token + body.slice(end);
    if (next.length > OUTREACH_LIMITS.body) return;
    setBody(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const data = await submit(
      message ? `/api/outreach/${message.id}` : "/api/outreach",
      message ? "PATCH" : "POST",
      { name, body },
      "Não foi possível salvar a abordagem.",
    );
    if (!data) return;
    showToast(message ? "Abordagem alterada." : "Abordagem cadastrada.");
    router.push("/abordagem");
    router.refresh();
  }

  const aiLeft = aiUsed === null ? null : Math.max(0, FREE_LIMITS.aiPerWeek - aiUsed);
  const preview = fillOutreach(body, { ...band, casa: "Bar do Porto", cidade: "Santos" });
  const missingEpk = !band.epk && pendingFields(body).includes("epk");

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      {error ? <Alert>{error}</Alert> : null}

      {aiEnabled ? (
        <Card title="Gerar com IA" description={
            band.epk
              ? "A IA usa o nome da banda, a frase e o release do EPK. Revise o texto antes de salvar."
              : "A IA usa só o nome da banda e o que você escrever abaixo. Com o EPK publicado, usa também a frase e o release. Revise o texto antes de salvar."
          }>
          <div className="flex flex-col gap-4">
            {ai.error ? <Alert>{ai.error}</Alert> : null}
            <TextAreaField
              label={band.epk ? "O que a mensagem deve destacar? (opcional)" : "Como é o show e o que destacar?"}
              rows={3}
              maxLength={OUTREACH_LIMITS.brief}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Ex.: show em formato voz e violão para bares, com repertório de samba e MPB."
              hint="Não escreva dados pessoais nem valores de cachê. O texto vai para o Gemini, do Google, que pode usá-lo para melhorar os produtos dele, inclusive com revisão por pessoas."
            />
            <SelectField
              label="Tom"
              className="max-w-56"
              value={tone}
              onChange={(e) => setTone(e.target.value as OutreachTone)}
            >
              {OUTREACH_TONES.map((t) => (
                <option key={t} value={t}>
                  {OUTREACH_TONE_LABELS[t]}
                </option>
              ))}
            </SelectField>
            <div>
              <Button variant="secondary" icon={AiIcon} loading={ai.loading} disabled={aiLeft === 0} onClick={() => void generate()}>
                {ai.loading ? "Gerando…" : body.trim() ? "Gerar outra mensagem" : "Gerar mensagem"}
              </Button>
              {aiLeft !== null ? (
                <p className="mt-2 text-sm text-fg-muted">
                  {aiLeft === 0
                    ? `As ${FREE_LIMITS.aiPerWeek} gerações desta semana já foram usadas. Na segunda-feira dá para gerar mais.`
                    : `${aiLeft === 1 ? "Resta 1 geração" : `Restam ${aiLeft} gerações`} nesta semana no plano Grátis.`}
                </p>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}

      <TextField
        label="Nome da abordagem"
        required
        maxLength={OUTREACH_LIMITS.name}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Ex.: Bares, voz e violão"
        hint="Só a banda vê. Serve para escolher a mensagem no Fluxo de contatos."
      />

      <div ref={bodyRef} className="flex flex-col gap-3">
        <TextAreaField
          label="Mensagem"
          required
          rows={12}
          maxLength={OUTREACH_LIMITS.body}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setPrevious(null);
          }}
          hint={`${body.length} de ${OUTREACH_LIMITS.body} caracteres. No WhatsApp, mensagens curtas funcionam melhor.`}
        />
        <div className="flex flex-wrap gap-2">
          {body.trim() ? null : (
            <Button
              variant="secondary"
              size="sm"
              icon={TextIcon}
              onClick={() => replaceBody(starterMessage(!!band.epk))}
            >
              Usar modelo pronto
            </Button>
          )}
          {previous !== null ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setBody(previous);
                setPrevious(null);
              }}
            >
              Voltar ao texto anterior
            </Button>
          ) : null}
        </div>
        <div role="group" aria-label="Inserir campo na mensagem">
          <p className="mb-2 text-sm text-fg-muted">
            Insira campos que o Fluxo de contatos preenche com os dados de cada casa:
          </p>
          <div className="flex flex-wrap gap-2">
            {OUTREACH_FIELDS.map((f) => (
              <Button key={f} variant="secondary" size="sm" onClick={() => insertField(f)}>
                {OUTREACH_FIELD_LABELS[f]}
              </Button>
            ))}
          </div>
        </div>
        {missingEpk ? (
          <Alert tone="warning">
            A mensagem usa o link do EPK, mas ele ainda não está publicado. Publique em{" "}
            <Link href="/epk" className="underline">
              EPK profissional
            </Link>{" "}
            antes de enviar.
          </Alert>
        ) : null}
      </div>

      {body.trim() ? (
        <Card muted title="Prévia" description="Exemplo com uma casa chamada Bar do Porto, em Santos.">
          <p className="whitespace-pre-wrap break-words text-sm text-fg">{preview}</p>
        </Card>
      ) : null}

      <FormActions
        loading={loading}
        submitLabel={message ? "Salvar alterações" : "Cadastrar abordagem"}
        cancelHref="/abordagem"
      />
    </form>
  );
}
