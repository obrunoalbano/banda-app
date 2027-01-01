"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { CheckboxField, TextField } from "@/components/ui/fields";
import { DeleteIcon, ImageIcon } from "@/components/ui/icons";
import { hintClass, labelClass, linkClass } from "@/components/ui/styles";
import { showToast } from "@/components/ui/Toast";
import { EPK_LIMITS, EPK_PHOTO_LABEL } from "@/lib/epk";
import type { EpkContent } from "@/lib/epk-query";
import { useEpkSection, useEpkUpload } from "./epk-hooks";
import { ImagePicker, SaveRow } from "./EpkParts";

/** Proporção da capa no celular (390 × 460): abaixo dela a foto não perde as laterais. */
const PHONE_RATIO = 390 / 460;

export function EpkCoverSection({
  bandName,
  tagline,
  showBandType,
  showRating,
  typeText,
  canEditBand,
  cover,
  enabled,
}: {
  bandName: string;
  tagline: string | null;
  showBandType: boolean;
  showRating: boolean;
  /** "Banda autoral", como aparece na capa; `null` = tipo não informado em Dados da banda. */
  typeText: string | null;
  canEditBand: boolean;
  cover: EpkContent["cover"];
  enabled: boolean;
}) {
  const router = useRouter();
  const focusId = useId();
  const { upload, progress, error: uploadError } = useEpkUpload("/api/epk/cover");
  const section = useEpkSection({ tagline: tagline ?? "", showBandType, showRating, focus: cover?.focus ?? 50 });
  const { draft, setDraft } = section;
  const cropped = cover && cover.width / cover.height > PHONE_RATIO;

  return (
    <Card title="Capa" description="A foto fica ao fundo, com o nome da banda e a frase por cima.">
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          const { tagline, showBandType, showRating, focus } = draft;
          void section.save({ tagline, showBandType, showRating, coverFocus: focus }, "Capa salva.");
        }}
      >
        <div className="flex flex-col gap-3">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagem já otimizada no envio
            <img
              src={cover.small}
              alt="Foto de capa atual"
              width={cover.width}
              height={cover.height}
              className="h-auto max-h-80 w-full rounded-lg border border-line bg-surface-sunken object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong px-4 py-10 text-sm text-fg-subtle">
              <ImageIcon className="size-8" strokeWidth={1.5} aria-hidden />
              Sem foto de capa
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <ImagePicker
              label={cover ? "Trocar foto" : "Enviar foto"}
              progress={progress}
              onFiles={(files) =>
                void upload(files.slice(0, 1), () => {
                  section.patchSaved({ focus: 50 });
                  return "Foto de capa salva.";
                })
              }
            />
            {cover && !enabled ? (
              <ConfirmButton
                label="Remover foto"
                icon={DeleteIcon}
                variant="ghost"
                title="Remover a foto de capa?"
                description="A foto sai do EPK. Você pode enviar outra quando quiser."
                confirmLabel="Remover"
                tone="danger"
                onConfirm={async () => {
                  const res = await fetch("/api/epk/cover", { method: "DELETE" });
                  if (!res.ok) return "Não foi possível remover. Tente de novo.";
                  showToast("Foto de capa removida.");
                  router.refresh();
                  return null;
                }}
              />
            ) : null}
          </div>
          <p className={hintClass}>{EPK_PHOTO_LABEL}. Prefira uma foto deitada, com pelo menos 1.000 pixels de largura.</p>
          {uploadError ? <Alert>{uploadError}</Alert> : null}
        </div>

        <TextField
          label="Frase"
          maxLength={EPK_LIMITS.tagline}
          value={draft.tagline}
          onChange={(e) => setDraft((d) => ({ ...d, tagline: e.target.value }))}
          hint={`Uma linha que diz como é o show de ${bandName}. ${draft.tagline.length}/${EPK_LIMITS.tagline}`}
        />

        <CheckboxField
          label="Mostrar o tipo da banda"
          // Sem tipo informado não há o que mostrar, mas quem já tinha marcado pode desmarcar.
          disabled={!typeText && !draft.showBandType}
          checked={draft.showBandType}
          onChange={(e) => setDraft((d) => ({ ...d, showBandType: e.target.checked }))}
          hint={
            typeText ? (
              `Aparece na capa, abaixo da frase: “${typeText}”.`
            ) : (
              <>
                O tipo ainda não foi informado.{" "}
                {canEditBand ? (
                  <Link href="/banda" className={linkClass}>
                    Informar em Dados da banda
                  </Link>
                ) : (
                  "Peça para quem administra a banda informar em Dados da banda."
                )}
              </>
            )
          }
        />

        <CheckboxField
          label="Mostrar a avaliação geral"
          checked={draft.showRating}
          onChange={(e) => setDraft((d) => ({ ...d, showRating: e.target.checked }))}
          hint={
            <>
              Coloca na capa a média das notas de quem contratou a banda. Vocês acompanham a nota no{" "}
              <Link href="/inicio" className={linkClass}>
                Início
              </Link>
              .
            </>
          }
        />

        {cropped ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- recorte da capa no celular */}
            <img
              src={cover.small}
              alt="Recorte da foto no celular"
              className="aspect-[390/460] w-32 shrink-0 rounded-lg border border-line object-cover"
              style={{ objectPosition: `${draft.focus}% 50%` }}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <label htmlFor={focusId} className={labelClass}>
                Parte da foto que aparece no celular
              </label>
              <input
                id={focusId}
                type="range"
                min={0}
                max={100}
                step={1}
                value={draft.focus}
                aria-describedby={`${focusId}-hint`}
                aria-valuetext={`${draft.focus}% da esquerda para a direita`}
                onChange={(e) => setDraft((d) => ({ ...d, focus: Number(e.target.value) }))}
                className="h-11 w-full max-w-sm cursor-pointer accent-primary"
              />
              <p id={`${focusId}-hint`} className={hintClass}>
                A tela em pé corta as laterais da foto. Arraste até o principal aparecer.
              </p>
            </div>
          </div>
        ) : null}

        <SaveRow {...section} label="Salvar capa" />
      </form>
    </Card>
  );
}
