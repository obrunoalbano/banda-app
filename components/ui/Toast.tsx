"use client";

import { useEffect, useState } from "react";
import { CloseIcon, SuccessIcon } from "./icons";

const EVENT = "banda:toast";
const STORAGE_KEY = "banda:toast";
const DURATION_MS = 4500;

/**
 * Aviso curto de sucesso depois de uma ação que muda de página (ex.: "Show cadastrado.").
 * Chame antes do `router.push`: o `<Toaster>` do layout raiz continua montado e mostra o aviso
 * na página seguinte. Guardado também no sessionStorage para navegações completas (recarga).
 * Erros NÃO usam toast: ficam no formulário, com `Alert`.
 */
export function showToast(message: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY, message);
  } catch {
    // Sem storage (aba privada): o evento abaixo ainda funciona na navegação do cliente.
  }
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: message }));
}

/** Região de avisos (uma só, no layout raiz). Acima da barra de abas no celular. */
export function Toaster() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string) => {
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {}
      setMessage(text);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), DURATION_MS);
    };
    const onToast = (e: Event) => show((e as CustomEvent<string>).detail);
    window.addEventListener(EVENT, onToast);
    // Aviso deixado por uma página antes de uma navegação completa.
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(STORAGE_KEY);
    } catch {}
    if (pending) queueMicrotask(() => show(pending));
    return () => {
      window.removeEventListener(EVENT, onToast);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 md:inset-x-auto md:bottom-6 md:right-6 md:px-0"
    >
      {message ? (
        <div className="pointer-events-auto flex max-w-md items-center gap-2 rounded-lg bg-primary py-2 pl-4 pr-2 text-sm text-on-primary shadow-lg">
          <SuccessIcon className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">{message}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            aria-label="Fechar aviso"
            className="flex size-9 shrink-0 items-center justify-center rounded-md opacity-80 hover:opacity-100"
          >
            <CloseIcon className="size-4" aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}
