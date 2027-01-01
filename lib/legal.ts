import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Termos de uso e política de privacidade. O texto mora em `docs/legal/*.md` (fonte única): as páginas
 * `/termos` e `/privacidade` são estáticas e leem o arquivo no build. O leitor abaixo entende só o que
 * esses dois arquivos usam: títulos, parágrafos, listas, tabelas, negrito, código e links.
 */
export const LEGAL_PAGES = {
  "termos-de-uso.md": "/termos",
  "politica-de-privacidade.md": "/privacidade",
} as const;

export type LegalFile = keyof typeof LEGAL_PAGES;

export type LegalInline =
  | { type: "text" | "code" | "placeholder"; text: string }
  | { type: "bold"; children: LegalInline[] }
  | { type: "link"; text: string; href: string };

export type LegalBlock =
  | { type: "heading"; id: string; text: string }
  | { type: "paragraph"; content: LegalInline[] }
  | { type: "list"; items: LegalInline[][] }
  | { type: "table"; headers: string[]; rows: LegalInline[][][] };

export type LegalDocument = {
  title: string;
  /** Linha "Última atualização: …", mostrada sob o título. */
  updated: LegalInline[];
  blocks: LegalBlock[];
  /** Ainda há campos entre colchetes a preencher. */
  isDraft: boolean;
};

const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\[([^\]]+)\]/g;

export function parseLegalInline(source: string): LegalInline[] {
  const parts: LegalInline[] = [];
  let last = 0;
  for (const match of source.matchAll(INLINE)) {
    if (match.index > last) parts.push({ type: "text", text: source.slice(last, match.index) });
    const [all, bold, code, linkText, href, placeholder] = match;
    if (bold) parts.push({ type: "bold", children: parseLegalInline(bold) });
    else if (code) parts.push({ type: "code", text: code });
    else if (linkText) {
      // No repositório os documentos se ligam pelo nome do arquivo; no app, pelo endereço da página.
      parts.push({ type: "link", text: linkText, href: LEGAL_PAGES[href as LegalFile] ?? href });
    } else parts.push({ type: "placeholder", text: placeholder });
    last = match.index + all.length;
  }
  if (last < source.length) parts.push({ type: "text", text: source.slice(last) });
  return parts;
}

const hasPlaceholder = (parts: LegalInline[]): boolean =>
  parts.some((p) => p.type === "placeholder" || (p.type === "bold" && hasPlaceholder(p.children)));

const anchor = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const cells = (row: string) =>
  row
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

export function parseLegalDocument(source: string): LegalDocument {
  let title = "";
  let updated: LegalInline[] = [];
  const blocks: LegalBlock[] = [];
  for (const chunk of source.trim().split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((line) => line.trim());
    const text = lines.join(" ");
    if (text.startsWith("# ")) title = text.slice(2);
    else if (text.startsWith("## ")) blocks.push({ type: "heading", id: anchor(text), text: text.slice(3) });
    // Nota interna do arquivo ("RASCUNHO…"): a página mostra o próprio aviso.
    else if (text.startsWith(">")) continue;
    else if (text.startsWith("Última atualização:")) updated = parseLegalInline(text);
    else if (text.startsWith("|")) {
      const [header, , ...rows] = lines;
      blocks.push({ type: "table", headers: cells(header), rows: rows.map((r) => cells(r).map(parseLegalInline)) });
    } else if (lines.every((line) => line.startsWith("- "))) {
      blocks.push({ type: "list", items: lines.map((line) => parseLegalInline(line.slice(2))) });
    } else blocks.push({ type: "paragraph", content: parseLegalInline(text) });
  }
  const isDraft =
    hasPlaceholder(updated) ||
    blocks.some((b) => {
      if (b.type === "paragraph") return hasPlaceholder(b.content);
      if (b.type === "list") return b.items.some(hasPlaceholder);
      return b.type === "table" && b.rows.some((row) => row.some(hasPlaceholder));
    });
  return { title, updated, blocks, isDraft };
}

export function readLegalDocument(file: LegalFile): LegalDocument {
  return parseLegalDocument(readFileSync(join(process.cwd(), "docs", "legal", file), "utf8"));
}
