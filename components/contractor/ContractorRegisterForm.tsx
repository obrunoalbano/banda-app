"use client";

import { CitySelectFields } from "@/components/CitySelectFields";
import { VerifyEmailSent } from "@/components/contractor/VerifyEmailSent";
import { PrivacyLink, TermsLink } from "@/components/legal/LegalLinks";
import { Alert } from "@/components/ui/Alert";
import { AuthLayout } from "@/components/ui/AuthLayout";
import { Button } from "@/components/ui/Button";
import { CheckboxField, PasswordField, PhoneField, TextField } from "@/components/ui/fields";
import { linkClass } from "@/components/ui/styles";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import Link from "next/link";
import { useState } from "react";

/** Tela inteira do cadastro: ao concluir, vira "Confirme seu email". */
export function ContractorRegisterForm() {
  const { submit, loading, error } = useJsonSubmit();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    state: "",
    city: "",
    password: "",
    acceptTerms: false,
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = await submit("/api/contractor/register", "POST", form, "Não foi possível cadastrar.");
    if (!data) return;
    setSentTo(form.email.trim().toLowerCase());
    window.scrollTo({ top: 0 });
  }

  if (sentTo) {
    return (
      <AuthLayout title="Confirme seu email">
        <VerifyEmailSent email={sentTo} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Criar conta de contratante"
      description="Para um evento ou para suas casas de show. É grátis."
      footer={
        <>
          Já tem conta?{" "}
          <Link href="/contratante/entrar" className={linkClass}>
            Entrar
          </Link>
          <span className="mt-2 block">
            Tem uma banda?{" "}
            <Link href="/cadastro" className={linkClass}>
              Cadastrar a banda
            </Link>
          </span>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField
          label="Seu nome"
          required
          autoComplete="name"
          maxLength={120}
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(e) => set({ email: e.target.value })}
          hint="Você vai confirmar este email antes de entrar."
        />
        <PhoneField
          label="Telefone"
          required
          value={form.phone}
          onValueChange={(phone) => set({ phone })}
          hint="Só a banda para quem você pedir contato vê este número."
        />
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <CitySelectFields state={form.state} city={form.city} onChange={set} stateLabel="Estado" />
          </div>
          <p className="mt-1.5 text-xs text-fg-subtle">A busca já começa por esta cidade.</p>
        </div>
        <PasswordField
          label="Senha"
          autoComplete="new-password"
          minLength={8}
          required
          value={form.password}
          onChange={(e) => set({ password: e.target.value })}
          hint="Mínimo de 8 caracteres"
        />
        <CheckboxField
          label={
            <>
              Li e aceito os <TermsLink /> e a <PrivacyLink />.
            </>
          }
          required
          checked={form.acceptTerms}
          onChange={(e) => set({ acceptTerms: e.target.checked })}
        />
        {error ? <Alert>{error}</Alert> : null}
        <Button type="submit" loading={loading} className="w-full">
          {loading ? "Criando…" : "Criar conta"}
        </Button>
      </form>
    </AuthLayout>
  );
}
