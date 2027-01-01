"use client";

import { confirmContractorEmail } from "@/app/contratante/entrar/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useActionState } from "react";

/** Um toque a mais de propósito: programas de email abrem links sozinhos e gastariam o token. */
export function ConfirmEmailForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(confirmContractorEmail, { error: null });
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error ? <Alert>{state.error}</Alert> : null}
      <input type="hidden" name="token" value={token} />
      <Button type="submit" loading={pending} className="w-full">
        {pending ? "Confirmando…" : "Confirmar e entrar"}
      </Button>
    </form>
  );
}
