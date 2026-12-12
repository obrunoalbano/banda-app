import type { PixKeyType } from "@/app/generated/prisma/enums";
import { maskPhoneBr } from "./format";

/**
 * Chave Pix do integrante (repasse do cachê). CPF e telefone são guardados só com dígitos
 * (telefone = DDD + número, sem o 55); "Outro" = email ou chave aleatória, como digitado.
 */

export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  CPF: "CPF",
  TELEFONE: "Telefone",
  OUTRO: "Outro (email ou chave aleatória)",
};

export const PIX_KEY_MAX = 140;

/** CPF válido (11 dígitos + dígitos verificadores; recusa sequências repetidas). */
export function isValidCpf(digits: string): boolean {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(digits[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]);
}

/** Valida e normaliza a chave para gravar. */
export function normalizePixKey(
  type: PixKeyType,
  raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) return { ok: false, error: "Informe a chave Pix" };
  if (type === "CPF") {
    const digits = text.replace(/\D/g, "");
    return isValidCpf(digits) ? { ok: true, value: digits } : { ok: false, error: "CPF inválido" };
  }
  if (type === "TELEFONE") {
    let digits = text.replace(/\D/g, "");
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) digits = digits.slice(2);
    return /^\d{10,11}$/.test(digits)
      ? { ok: true, value: digits }
      : { ok: false, error: "Telefone inválido: informe DDD e número" };
  }
  return text.length <= PIX_KEY_MAX ? { ok: true, value: text } : { ok: false, error: "Chave muito longa" };
}

/** O que vai para a área de transferência (formato aceito pelos apps de banco). */
export function pixKeyForCopy(type: PixKeyType, key: string): string {
  if (type === "TELEFONE") return `+55${key}`;
  return key;
}

/** Chave para exibir: CPF 123.456.789-09, telefone (11) 99999-9999. */
export function formatPixKey(type: PixKeyType, key: string): string {
  if (type === "CPF" && key.length === 11) {
    return `${key.slice(0, 3)}.${key.slice(3, 6)}.${key.slice(6, 9)}-${key.slice(9)}`;
  }
  if (type === "TELEFONE") return maskPhoneBr(key);
  return key;
}

/** Máscara de CPF enquanto digita: 52998224725 → 529.982.247-25. */
export function maskCpf(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}
