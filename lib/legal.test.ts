import { describe, expect, it } from "vitest";
import { LEGAL_PAGES, parseLegalDocument, parseLegalInline, readLegalDocument, type LegalFile } from "./legal";

describe("parseLegalInline", () => {
  it("separa negrito, código, link e campo a preencher", () => {
    expect(parseLegalInline("Veja a [Política](politica-de-privacidade.md) e `banda_atual`.")).toEqual([
      { type: "text", text: "Veja a " },
      { type: "link", text: "Política", href: "/privacidade" },
      { type: "text", text: " e " },
      { type: "code", text: "banda_atual" },
      { type: "text", text: "." },
    ]);
    expect(parseLegalInline("**[email]**")).toEqual([
      { type: "bold", children: [{ type: "placeholder", text: "email" }] },
    ]);
  });
});

describe("parseLegalDocument", () => {
  const source = [
    "# Termos",
    "> **RASCUNHO**, campos entre [colchetes].",
    "Última atualização: 1 de janeiro",
    "## 1. Sua conta",
    "- Um\n- Dois",
    "| Dado | Prazo |\n| --- | --- |\n| **Conta** | 30 dias |",
    "Fim.",
  ].join("\n\n");

  it("lê título, seções, listas e tabelas, sem a nota interna", () => {
    const doc = parseLegalDocument(source);
    expect(doc.title).toBe("Termos");
    expect(doc.blocks.map((b) => b.type)).toEqual(["heading", "list", "table", "paragraph"]);
    expect(doc.blocks[0]).toMatchObject({ id: "1-sua-conta", text: "1. Sua conta" });
    expect(doc.blocks[2]).toMatchObject({ headers: ["Dado", "Prazo"] });
    expect(doc.isDraft).toBe(false);
  });

  it("é rascunho enquanto houver campo entre colchetes, também em lista e tabela", () => {
    expect(parseLegalDocument(source.replace("- Dois", "- Dois [x]")).isDraft).toBe(true);
    expect(parseLegalDocument(source.replace("30 dias", "[30] dias")).isDraft).toBe(true);
  });
});

describe("documentos do repositório", () => {
  it.each(Object.keys(LEGAL_PAGES) as LegalFile[])("%s é lido por inteiro", (file) => {
    const doc = readLegalDocument(file);
    expect(doc.title).not.toBe("");
    expect(doc.updated.length).toBeGreaterThan(0);
    // Marcação que o leitor não entende apareceria crua na página.
    const raw = JSON.stringify(doc.blocks);
    expect(raw).not.toMatch(/\*\*|`|\]\(|"text":"#/);
    for (const block of doc.blocks) {
      if (block.type === "table") expect(block.rows.every((r) => r.length === block.headers.length)).toBe(true);
    }
  });
});
