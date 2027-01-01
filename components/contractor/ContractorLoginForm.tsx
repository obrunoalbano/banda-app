"use client";

import { contractorLogin, type ContractorLoginState } from "@/app/contratante/entrar/actions";
import { VerifyEmailSent } from "@/components/contractor/VerifyEmailSent";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { PasswordField, TextField } from "@/components/ui/fields";
import { subtleLinkClass } from "@/components/ui/styles";
import Link from "next/link";
import { useActionState } from "react";

export function ContractorLoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action, pending] = useActionState<ContractorLoginState, FormData>(contractorLogin, {
    error: null,
    email: "",
  });
  if (state.unverified) return <VerifyEmailSent email={state.email} sent={false} />;
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error ? <Alert>{state.error}</Alert> : null}
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <TextField label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      <PasswordField label="Senha" name="password" autoComplete="current-password" required />
      <Link href="/contratante/esqueci-senha" className={`${subtleLinkClass} -mt-2 self-end`}>
        Esqueci minha senha
      </Link>
      <Button type="submit" loading={pending} className="mt-2 w-full">
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
