import { describe, expect, it } from "vitest";
import { fieldList, fillOutreach, OUTREACH_LIMITS, pendingFields, starterMessage, whatsappMessageHref } from "./outreach";
import { cleanGenerated, outreachInputBlock, outreachUserPrompt, readGenerated } from "./outreach-prompt";
import { outreachGenerateSchema, outreachSchema } from "./validations";

describe("campos da mensagem", () => {
  it("troca todas as ocorrências, sem diferenciar maiúsculas", () => {
    expect(fillOutreach("{casa}, {Casa} e {cidade}", { casa: "Bar X", cidade: "Santos" })).toBe("Bar X, Bar X e Santos");
  });

  it("valor com $ ou chaves entra literalmente", () => {
    expect(fillOutreach("Oi {casa}!", { casa: "$& {cidade}", cidade: "Santos" })).toBe("Oi $& {cidade}!");
  });

  it("campo sem valor continua no texto e aparece como pendente", () => {
    const text = fillOutreach("{casa} em {cidade}: {epk}", { casa: "Bar X", cidade: " ", epk: null });
    expect(text).toBe("Bar X em {cidade}: {epk}");
    expect(pendingFields(text)).toEqual(["cidade", "epk"]);
    expect(fieldList(["cidade", "epk"])).toBe("{cidade} e {epk}");
  });

  it("ignora chaves que não são campos", () => {
    expect(pendingFields("{cache} {}")).toEqual([]);
  });

  it("modelo pronto só cita o EPK quando publicado", () => {
    expect(pendingFields(starterMessage(true))).toEqual(["casa", "cidade", "banda", "epk"]);
    expect(starterMessage(false)).not.toContain("{epk}");
  });
});

it("link do WhatsApp leva a mensagem codificada", () => {
  const href = whatsappMessageHref("https://wa.me/5511999998888", "Olá & tchau\n#1 🎸");
  expect(new URL(href).searchParams.get("text")).toBe("Olá & tchau\n#1 🎸");
});

describe("IA", () => {
  const base = { bandName: "Banda", tagline: null, release: null, hasEpk: false, tone: "formal", brief: null } as const;

  it("não oferece o link sem EPK publicado e omite o que está vazio", () => {
    const prompt = outreachUserPrompt(base);
    expect(prompt).toContain("não use {epk}");
    expect(prompt).not.toMatch(/Frase|Release|pedido_da_banda|null/);
    expect(outreachUserPrompt({ ...base, hasEpk: true, brief: "voz e violão" })).toMatch(/inclua uma vez[\s\S]*voz e violão/);
  });

  it("sem release, frase nem pedido, não gera: a IA inventaria", () => {
    expect(outreachInputBlock(base)).toMatch(/como é o show/);
    expect(outreachInputBlock({ ...base, brief: "voz e violão" })).toBeNull();
    expect(outreachInputBlock({ ...base, release: "Quarteto." })).toBeNull();
  });

  it("nome gerado sai sem campos", () => {
    expect(cleanGenerated({ name: "Baile em {cidade}", message: "Oi" })?.name).toBe("Baile em");
  });

  it("lê a resposta do Gemini e recusa o que está incompleto ou fora do formato", () => {
    const reply = (text: string, status = "completed") => ({
      status,
      steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text }] }],
    });
    const json = JSON.stringify({ name: "Bares", message: "Oi, {casa}!" });
    expect(readGenerated(reply(json))).toEqual({ name: "Bares", body: "Oi, {casa}!" });
    expect(readGenerated(reply(json, "incomplete"))).toBeNull();
    expect(readGenerated(reply("sem json"))).toBeNull();
    expect(readGenerated(reply('{"name":"x"}'))).toBeNull();
    expect(readGenerated({ error: {} })).toBeNull();
  });

  it("descarta resposta vazia ou longa demais", () => {
    expect(cleanGenerated(null)).toBeNull();
    expect(cleanGenerated({ name: "x", message: "  " })).toBeNull();
    expect(cleanGenerated({ name: "x", message: "a".repeat(OUTREACH_LIMITS.body + 1) })).toBeNull();
    expect(cleanGenerated({ name: " Bares ", message: " Oi " })).toEqual({ name: "Bares", body: "Oi" });
  });
});

describe("schemas", () => {
  it("nome e mensagem obrigatórios e com limite", () => {
    expect(outreachSchema.parse({ name: " A ", body: " Oi " })).toEqual({ name: "A", body: "Oi" });
    expect(outreachSchema.safeParse({ name: "A", body: " " }).success).toBe(false);
    expect(outreachSchema.safeParse({ name: "A", body: "a".repeat(2001) }).success).toBe(false);
  });

  it("pedido vazio vira null; tom desconhecido é recusado", () => {
    expect(outreachGenerateSchema.parse({ tone: "cordial", brief: "" })).toEqual({ tone: "cordial", brief: null });
    expect(outreachGenerateSchema.parse({ tone: "cordial" })).toEqual({ tone: "cordial", brief: null });
    expect(outreachGenerateSchema.safeParse({ tone: "agressivo" }).success).toBe(false);
  });
});
