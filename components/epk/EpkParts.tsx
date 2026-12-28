"use client";

import { useId } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { DeleteIcon, MoveDownIcon, MoveUpIcon, UploadIcon } from "@/components/ui/icons";
import { buttonClass, cx, iconButtonClass } from "@/components/ui/styles";
import { EPK_LIMITS } from "@/lib/epk";

/** Rodapé de uma seção do EPK: erro, botão Salvar e aviso de alteração pendente. */
export function SaveRow({
  dirty,
  loading,
  error,
  label,
}: {
  dirty: boolean;
  loading: boolean;
  error: string | null;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      {error ? <Alert>{error}</Alert> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={loading} disabled={!dirty}>
          {loading ? "Salvando…" : label}
        </Button>
        <p aria-live="polite" className="text-sm text-fg-muted">
          {dirty && !loading ? "Alterações não salvas" : null}
        </p>
      </div>
    </div>
  );
}

/** Subir, descer e remover um item de lista (foto, vídeo ou depoimento). */
export function ItemActions({
  name,
  index,
  count,
  disabled,
  onMove,
  onRemove,
  horizontal,
}: {
  /** Nome do item para o leitor de tela, ex.: "foto 2". */
  name: string;
  index: number;
  count: number;
  disabled?: boolean;
  onMove: (to: number) => void;
  /** Sem ele, a remoção fica por conta de quem usa (ex.: com confirmação). */
  onRemove?: () => void;
  /** Itens lado a lado (galeria): antes/depois em vez de acima/abaixo. */
  horizontal?: boolean;
}) {
  const turn = horizontal ? "-rotate-90" : undefined;
  return (
    <div className="flex items-center">
      <button
        type="button"
        className={iconButtonClass("sm")}
        disabled={disabled || index === 0}
        aria-label={horizontal ? `Mover ${name} para antes` : `Subir ${name}`}
        onClick={() => onMove(index - 1)}
      >
        <MoveUpIcon className={turn} aria-hidden />
      </button>
      <button
        type="button"
        className={iconButtonClass("sm")}
        disabled={disabled || index === count - 1}
        aria-label={horizontal ? `Mover ${name} para depois` : `Descer ${name}`}
        onClick={() => onMove(index + 1)}
      >
        <MoveDownIcon className={turn} aria-hidden />
      </button>
      {onRemove ? (
        <button
          type="button"
          className={iconButtonClass("sm")}
          disabled={disabled}
          aria-label={`Remover ${name}`}
          onClick={onRemove}
        >
          <DeleteIcon aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/** Botão que abre a escolha de imagem do aparelho. */
export function ImagePicker({
  label,
  progress,
  multiple,
  disabled,
  onFiles,
}: {
  label: string;
  /** Texto durante o envio ("Enviando 2 de 5…"); trava o botão. */
  progress: string | null;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const id = useId();
  const off = disabled || !!progress;
  return (
    <div className="relative">
      <input
        id={id}
        type="file"
        accept={EPK_LIMITS.acceptedTypes.join(",")}
        multiple={multiple}
        disabled={off}
        className="peer sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
      <label
        htmlFor={id}
        aria-live="polite"
        className={cx(
          buttonClass("secondary"),
          "cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-focus",
          off && "pointer-events-none opacity-60",
        )}
      >
        <UploadIcon aria-hidden />
        {progress ?? label}
      </label>
    </div>
  );
}
