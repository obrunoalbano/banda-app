"use client";

import { useInstallApp } from "@/components/InstallAppButton";
import { PRODUCT_NAME } from "@/components/ui/Brand";
import { Button } from "@/components/ui/Button";
import { CloseIcon, InstallIcon } from "@/components/ui/icons";
import { useEffect, useState } from "react";

const DISMISS_KEY = "banda:install-hint-dismissed";
/** Depois de fechado, o aviso volta só depois deste tempo. */
const DISMISS_DAYS = 30;
const SHOW_DELAY_MS = 1200;

function dismissedRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * Aviso compacto (toast, rodapé do login) para instalar o app no celular. "Como instalar" abre o passo a
 * passo (com "Instalar agora" quando o navegador oferece a instalação direta). Fica até a pessoa fechar;
 * fechado, volta em 30 dias. Não aparece no desktop nem com o app instalado.
 */
export function InstallAppToast() {
  const { mode, showSteps, dialog } = useInstallApp();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (mode === "hidden" || dismissedRecently()) return;
    const timer = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [mode]);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Sem storage (aba privada): só esconde nesta visita.
    }
  }

  return (
    <>
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-3"
      >
        {visible && mode !== "hidden" ? (
          <div className="pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-lg border border-line bg-surface py-1.5 pl-3 pr-1 text-sm text-fg shadow-lg">
            <InstallIcon className="size-4 shrink-0 text-fg-subtle" aria-hidden />
            <span className="min-w-0 flex-1 truncate">Instale o {PRODUCT_NAME}</span>
            <Button size="sm" variant="secondary" onClick={showSteps}>
              Como instalar
            </Button>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Fechar aviso de instalação"
              className="flex size-9 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-sunken hover:text-fg"
            >
              <CloseIcon className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
      {dialog}
    </>
  );
}
