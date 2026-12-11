"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { PasswordField, TextField } from "@/components/ui/fields";
import { subtleLinkClass } from "@/components/ui/styles";

/** Evita open redirect; só paths relativos internos. */
function safeCallbackUrl(raw: string | null): string {
  const fallback = "/inicio";
  if (!raw) return fallback;
  const t = raw.trim();
  if (!t.startsWith("/") || t.startsWith("//")) return fallback;
  return t;
}

function messageForAuthError(error: string | null, code: string | null): string | null {
  if (code === "disabled_or_expired") {
    return "Sua sessão terminou ou a conta foi desativada. Entre novamente.";
  }
  if (!error) return null;
  if (code === "disabled") {
    return "Esta conta está desativada. Fale com o suporte.";
  }
  if (code === "rate_limited") {
    return "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.";
  }
  if (error === "CredentialsSignin" || error === "CallbackRouteError") {
    return "Email ou senha incorretos.";
  }
  return "Não foi possível entrar. Tente novamente.";
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));
  const registered = searchParams.get("registered") === "1";
  const passwordReset = searchParams.get("reset") === "1";
  const urlAuthError = messageForAuthError(searchParams.get("error"), searchParams.get("code"));
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // `redirect: false` quebra em produção quando `data.url` vem relativo:
      // o next-auth faz `new URL(data.url)` e lança antes de devolver o resultado.
      await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        callbackUrl,
        redirect: true,
      });
    } catch {
      setError("Não foi possível entrar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {registered && <Alert tone="success">Cadastro concluído. Faça login com seu email e senha.</Alert>}
      {passwordReset && <Alert tone="success">Senha alterada. Entre com a nova senha.</Alert>}
      {(error ?? urlAuthError) && <Alert>{error ?? urlAuthError}</Alert>}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <PasswordField
        label="Senha"
        name="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Link href="/esqueci-senha" className={`${subtleLinkClass} -mt-2 self-end`}>
        Esqueci minha senha
      </Link>
      <Button type="submit" loading={loading} className="mt-2 w-full">
        {loading ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
