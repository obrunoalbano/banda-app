import { describe, expect, it } from "vitest";
import { formatPixKey, isValidCpf, maskCpf, normalizePixKey, pixKeyForCopy } from "./pix";

describe("chave Pix", () => {
  it("CPF: valida dígitos verificadores e guarda só números", () => {
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("52998224724")).toBe(false);
    expect(isValidCpf("11111111111")).toBe(false);
    expect(normalizePixKey("CPF", "529.982.247-25")).toEqual({ ok: true, value: "52998224725" });
    expect(normalizePixKey("CPF", "123")).toEqual({ ok: false, error: "CPF inválido" });
  });

  it("telefone: DDD + número, sem o 55", () => {
    expect(normalizePixKey("TELEFONE", "(11) 98765-4321")).toEqual({ ok: true, value: "11987654321" });
    expect(normalizePixKey("TELEFONE", "+55 11 98765-4321")).toEqual({ ok: true, value: "11987654321" });
    expect(normalizePixKey("TELEFONE", "1133334444")).toEqual({ ok: true, value: "1133334444" });
    expect(normalizePixKey("TELEFONE", "98765")).toMatchObject({ ok: false });
  });

  it("outro: como digitado (sem espaços nas pontas)", () => {
    expect(normalizePixKey("OUTRO", "  ana@banda.com ")).toEqual({ ok: true, value: "ana@banda.com" });
    expect(normalizePixKey("OUTRO", "   ")).toEqual({ ok: false, error: "Informe a chave Pix" });
    expect(normalizePixKey("OUTRO", "x".repeat(141))).toMatchObject({ ok: false });
  });

  it("copiar e exibir", () => {
    expect(pixKeyForCopy("TELEFONE", "11987654321")).toBe("+5511987654321");
    expect(pixKeyForCopy("CPF", "52998224725")).toBe("52998224725");
    expect(formatPixKey("CPF", "52998224725")).toBe("529.982.247-25");
    expect(formatPixKey("TELEFONE", "11987654321")).toBe("(11) 98765-4321");
    expect(formatPixKey("OUTRO", "ana@banda.com")).toBe("ana@banda.com");
  });

  it("máscara de CPF", () => {
    expect(maskCpf("529")).toBe("529");
    expect(maskCpf("5299822")).toBe("529.982.2");
    expect(maskCpf("52998224725999")).toBe("529.982.247-25");
  });
});
