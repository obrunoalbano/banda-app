"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { shrinkImage } from "@/components/epk/shrink-image";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { EPK_LIMITS, EPK_PHOTO_LABEL } from "@/lib/epk";

/**
 * Rascunho de uma seção do EPK: cada bloco da tela tem o próprio botão Salvar. `dirty` = há
 * alteração não salva (também avisa ao fechar ou recarregar a página).
 */
export function useEpkSection<T>(initial: T) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify(draft) !== saved;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save(body: unknown, message: string) {
    const sent = JSON.stringify(draft);
    if (!(await submit("/api/epk", "PATCH", body))) return;
    setSaved(sent);
    showToast(message);
    router.refresh();
  }

  /** Mudança já gravada por outro caminho (ex.: troca da foto): entra no rascunho sem marcar pendência. */
  function patchSaved(patch: Partial<T>) {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved((s) => JSON.stringify({ ...JSON.parse(s), ...patch }));
  }

  return { draft, setDraft, dirty, save, patchSaved, loading, error };
}

/** Envio de fotos (uma por vez, na ordem escolhida). A foto vale na hora, sem botão Salvar. */
export function useEpkUpload(url: string) {
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sendOne(file: File): Promise<string | null> {
    if (!(EPK_LIMITS.acceptedTypes as readonly string[]).includes(file.type)) {
      return `Formato não aceito. Use ${EPK_PHOTO_LABEL}.`;
    }
    if (file.size > EPK_LIMITS.maxFileBytes) return "Arquivo maior que 25 MB. Escolha uma imagem menor.";
    let body: Blob;
    try {
      body = await shrinkImage(file);
    } catch {
      return "Não foi possível ler a imagem. Tente outro arquivo.";
    }
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": body.type }, body });
      if (res.ok) return null;
      const data = await res.json().catch(() => ({}));
      return typeof data.error === "string" ? data.error : "Não foi possível enviar.";
    } catch {
      return "Falha de conexão. Verifique sua internet e tente novamente.";
    }
  }

  async function upload(files: File[], message: (sent: number) => string) {
    setError(null);
    let sent = 0;
    for (const [i, file] of files.entries()) {
      setProgress(files.length > 1 ? `Enviando ${i + 1} de ${files.length}…` : "Enviando…");
      const problem = await sendOne(file);
      if (problem) {
        setError(files.length > 1 ? `${file.name}: ${problem}` : problem);
        break;
      }
      sent++;
    }
    setProgress(null);
    if (sent > 0) {
      showToast(message(sent));
      router.refresh();
    }
  }

  return { upload, progress, error, setError };
}
