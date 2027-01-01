"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { buttonClass, cx } from "@/components/ui/styles";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useState } from "react";

/** "Confirme seu email": depois do cadastro e para quem tenta entrar sem ter confirmado. */
export function VerifyEmailSent({ email, sent = true }: { email: string; sent?: boolean }) {
  const { submit, loading, error } = useJsonSubmit();
  const [wasSent, setWasSent] = useState(sent);
  const [resent, setResent] = useState(false);

  async function resend() {
    setResent(false);
    const data = await submit("/api/contractor/verify", "POST", { email }, "Não foi possível enviar. Tente novamente.");
    if (!data) return;
    setWasSent(true);
    setResent(true);
  }

  return (
    <div className="flex flex-col gap-5">
      {wasSent ? (
        <p className="break-words text-sm text-fg-muted">
          Enviamos um link para <strong className="font-medium text-fg">{email}</strong>. Abra o link para entrar e
          buscar bandas.
        </p>
      ) : (
        <p className="break-words text-sm text-fg-muted">
          Falta confirmar <strong className="font-medium text-fg">{email}</strong>. Abra o link que enviamos no cadastro
          ou peça outro.
        </p>
      )}
      {error ? <Alert>{error}</Alert> : null}
      {resent ? <Alert tone="success">Enviamos outro link. O anterior não vale mais.</Alert> : null}
      {wasSent ? (
        // <a>, e não Link: quando a pessoa já está no login, recarrega e mostra o formulário de novo.
        <a href="/contratante/entrar" className={cx(buttonClass(), "w-full")}>
          Já confirmei
        </a>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
        {wasSent ? "Não chegou? Veja o spam ou" : null}
        <Button variant="secondary" size="sm" onClick={() => void resend()} loading={loading}>
          {wasSent ? "Enviar de novo" : "Enviar o link"}
        </Button>
      </div>
    </div>
  );
}
