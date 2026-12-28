"use client";

import { arrayMove } from "@dnd-kit/sortable";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { DeleteIcon } from "@/components/ui/icons";
import { hintClass } from "@/components/ui/styles";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { EPK_LIMITS, EPK_PHOTO_LABEL } from "@/lib/epk";
import type { EpkContent } from "@/lib/epk-query";
import { useEpkUpload } from "./epk-hooks";
import { ImagePicker, ItemActions } from "./EpkParts";

/** Galeria do EPK. Envio, ordem e remoção valem na hora (sem botão Salvar). */
export function EpkPhotosSection({ photos }: { photos: EpkContent["photos"] }) {
  const router = useRouter();
  const { upload, progress, error: uploadError, setError } = useEpkUpload("/api/epk/photos");
  const { submit, loading, error: orderError } = useJsonSubmit();
  // Ordem mostrada enquanto o servidor confirma; ids que não existem mais são ignorados.
  const [order, setOrder] = useState<string[] | null>(null);
  const room = EPK_LIMITS.photos - photos.length;
  const list = order
    ? [...photos].sort((a, b) => rank(order, a.id) - rank(order, b.id))
    : photos;

  async function move(from: number, to: number) {
    const next = arrayMove(list, from, to).map((p) => p.id);
    setOrder(next);
    if (await submit("/api/epk", "PATCH", { photoOrder: next })) router.refresh();
    else setOrder(null);
  }

  return (
    <Card title="Fotos" description={`Até ${EPK_LIMITS.photos}, na ordem em que aparecem na página. Cada mudança já vale na hora.`}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <div>
            <ImagePicker
              label="Enviar fotos"
              progress={progress}
              multiple
              disabled={room <= 0}
              onFiles={(files) => {
                if (files.length > room) {
                  setError(
                    `Você escolheu ${files.length} fotos, mas só ${room === 1 ? "cabe mais 1" : `cabem mais ${room}`}.`,
                  );
                  return;
                }
                void upload(files, (n) => (n === 1 ? "Foto adicionada." : `${n} fotos adicionadas.`));
              }}
            />
          </div>
          <p className={hintClass}>
            {EPK_PHOTO_LABEL}. {photos.length}/{EPK_LIMITS.photos} enviadas.
          </p>
        </div>
        {uploadError ? <Alert>{uploadError}</Alert> : null}
        {orderError ? <Alert>{orderError}</Alert> : null}

        {list.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((photo, i) => (
              <li key={photo.id} className="overflow-hidden rounded-lg border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element -- imagem já otimizada no envio */}
                <img
                  src={photo.small}
                  alt={`Foto ${i + 1}`}
                  loading="lazy"
                  className="aspect-square w-full bg-surface-sunken object-contain"
                />
                <div className="flex flex-wrap items-center justify-between gap-1 p-1">
                  <ItemActions
                    name={`foto ${i + 1}`}
                    index={i}
                    count={list.length}
                    disabled={loading || !!progress}
                    horizontal
                    onMove={(to) => void move(i, to)}
                  />
                  <ConfirmButton
                    label="Remover"
                    size="sm"
                    variant="ghost"
                    icon={DeleteIcon}
                    title={`Remover a foto ${i + 1}?`}
                    description="A foto é apagada do EPK. Para voltar a usar, será preciso enviar de novo."
                    confirmLabel="Remover"
                    tone="danger"
                    onConfirm={async () => {
                      const res = await fetch(`/api/epk/photos/${photo.id}`, { method: "DELETE" });
                      if (!res.ok) return "Não foi possível remover. Tente de novo.";
                      showToast("Foto removida.");
                      router.refresh();
                      return null;
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Card>
  );
}

/** Posição na ordem escolhida; foto recém-enviada (fora dela) vai para o fim. */
function rank(order: string[], id: string): number {
  const at = order.indexOf(id);
  return at < 0 ? order.length : at;
}
