import { Alert } from "@/components/ui/Alert";
import { Brand, PRODUCT_SITE_URL } from "@/components/ui/Brand";
import { containerNarrowClass, linkClass } from "@/components/ui/styles";
import { LEGAL_PAGES, readLegalDocument, type LegalBlock, type LegalFile, type LegalInline } from "@/lib/legal";
import Link from "next/link";

const OTHER: Record<LegalFile, { file: LegalFile; label: string }> = {
  "termos-de-uso.md": { file: "politica-de-privacidade.md", label: "Política de privacidade" },
  "politica-de-privacidade.md": { file: "termos-de-uso.md", label: "Termos de uso" },
};

function Inline({ parts }: { parts: LegalInline[] }) {
  return parts.map((part, i) => {
    switch (part.type) {
      case "bold":
        return (
          <strong key={i} className="font-semibold text-fg">
            <Inline parts={part.children} />
          </strong>
        );
      case "link":
        return (
          <Link key={i} href={part.href} className={linkClass}>
            {part.text}
          </Link>
        );
      case "code":
        return (
          <code key={i} className="font-mono text-sm">
            {part.text}
          </code>
        );
      case "placeholder":
        return (
          <mark key={i} className="rounded-sm bg-warning-bg px-1 text-warning-fg">
            [{part.text}]
          </mark>
        );
      default:
        return part.text;
    }
  });
}

/** Tabela de texto corrido: no celular, cada linha vira um bloco com o nome da coluna em cada valor. */
function LegalTable({ headers, rows }: Extract<LegalBlock, { type: "table" }>) {
  return (
    <div className="mt-4 overflow-hidden rounded-lg border border-line bg-surface text-sm">
      <table className="block w-full text-left sm:table">
        <thead className="hidden border-b border-line bg-surface-muted sm:table-header-group">
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className="px-4 py-3 font-medium text-fg-muted">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block divide-y divide-line sm:table-row-group">
          {rows.map((row, i) => (
            <tr key={i} className="block space-y-2 px-4 py-3 sm:table-row sm:p-0">
              {row.map((cell, column) => (
                <td key={column} className="block align-top text-fg-muted sm:table-cell sm:px-4 sm:py-3">
                  {column > 0 ? <span className="block text-xs text-fg-subtle sm:hidden">{headers[column]}</span> : null}
                  <Inline parts={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case "heading":
      return (
        <h2 id={block.id} className="mt-10 scroll-mt-6 text-lg font-semibold text-fg">
          {block.text}
        </h2>
      );
    case "list":
      return (
        <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-fg-subtle">
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline parts={item} />
            </li>
          ))}
        </ul>
      );
    case "table":
      return <LegalTable {...block} />;
    default:
      return (
        <p className="mt-3">
          <Inline parts={block.content} />
        </p>
      );
  }
}

/** Página pública de um documento de `docs/legal`. */
export function LegalPage({ file }: { file: LegalFile }) {
  const doc = readLegalDocument(file);
  const other = OTHER[file];
  return (
    <div className={`${containerNarrowClass} flex-1`}>
      <header>
        <Brand href={PRODUCT_SITE_URL} />
      </header>
      <main className="mt-10 leading-relaxed text-fg-muted">
        <h1 className="text-2xl font-semibold text-fg">{doc.title}</h1>
        <p className="mt-2 text-sm text-fg-subtle">
          <Inline parts={doc.updated} />
        </p>
        {doc.isDraft ? (
          <Alert tone="warning" title="Rascunho" className="mt-6">
            Este texto ainda não vale. Faltam os campos marcados entre colchetes.
          </Alert>
        ) : null}
        {doc.blocks.map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </main>
      <footer className="mt-12 border-t border-line pt-6 text-sm">
        <Link href={LEGAL_PAGES[other.file]} className={linkClass}>
          {other.label}
        </Link>
      </footer>
    </div>
  );
}
