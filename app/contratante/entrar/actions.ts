"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { CONTRACTOR_HOME } from "@/lib/access";

/** `email` volta para o formulário (o React 19 limpa o form ao fim da action). */
export type ContractorLoginState = { error: string | null; email: string; unverified?: boolean };

/** Só caminhos da própria área (evita open redirect). */
function safeCallback(raw: FormDataEntryValue | null): string {
  const path = typeof raw === "string" ? raw : "";
  return /^\/contratante\/[\w\-./?=&%]*$/.test(path) ? path : CONTRACTOR_HOME;
}

const codeOf = (error: AuthError) => ("code" in error ? (error as { code?: string }).code : undefined);

/** Login do contratante via Server Action: os erros ficam nesta tela (não caem em /login, das bandas). */
export async function contractorLogin(
  _prev: ContractorLoginState,
  formData: FormData,
): Promise<ContractorLoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  try {
    await signIn("contractor", { email, password: String(formData.get("password") ?? ""), redirect: false });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    const code = codeOf(error);
    if (code === "unverified") return { error: null, email, unverified: true };
    if (code === "rate_limited") return { error: "Muitas tentativas. Aguarde alguns minutos.", email };
    if (code === "disabled") return { error: "Esta conta está desativada. Fale com o suporte.", email };
    return { error: "Email ou senha incorretos.", email };
  }
  redirect(safeCallback(formData.get("callbackUrl")));
}

/** Link do email: confirma e já entra. Link usado, vencido ou inválido volta com aviso. */
export async function confirmContractorEmail(
  _prev: { error: string | null },
  formData: FormData,
): Promise<{ error: string | null }> {
  try {
    await signIn("contractor", { verifyToken: String(formData.get("token") ?? ""), redirect: false });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    if (codeOf(error) === "rate_limited") return { error: "Muitas tentativas. Aguarde alguns minutos." };
    return { error: "Este link já foi usado ou expirou. Entre com seu email e senha para receber outro." };
  }
  redirect(CONTRACTOR_HOME);
}
