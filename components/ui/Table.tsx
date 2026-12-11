import Link from "next/link";
import { cx, rowLinkClass } from "./styles";

/*
 * Tabela de listagem responsiva, pelo ESPAÇO DISPONÍVEL (container query), não pela janela:
 * - container ≥ 48rem (768px, `@3xl`): tabela normal;
 * - menor (celular, tablet, notebook com o menu lateral aberto): cada linha vira um card
 *   empilhado; cada célula mostra seu `label` (passe sempre!).
 * `overflow-x-auto` é a garantia: uma tabela mais larga que o espaço rola, nunca esconde colunas.
 *
 * Linha que abre um registro: use `<RowLink>` no nome (a linha/card inteiro vira área de clique) e
 * marque a coluna "Detalhes" com `cardHidden` (redundante no card). Outros links/botões na mesma linha
 * precisam de `relative z-10` para ficarem acima da área de clique.
 */

export function Table({
  caption,
  headers,
  children,
}: {
  /** Descrição para leitores de tela (ex.: "Casas de show cadastradas"). */
  caption: string;
  headers: { label: string; align?: "right" }[];
  children: React.ReactNode;
}) {
  return (
    <div className="@container overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="hidden border-b border-line bg-surface-muted @3xl:table-header-group">
          <tr>
            {headers.map((h) => (
              <th
                key={h.label}
                scope="col"
                className={cx("px-4 py-3 font-medium text-fg-muted", h.align === "right" && "text-right")}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({ children }: { children: React.ReactNode }) {
  return (
    <tr className="relative grid grid-cols-2 gap-x-4 gap-y-2 px-4 py-3 hover:bg-surface-muted @3xl:table-row @3xl:p-0">
      {children}
    </tr>
  );
}

export function Td({
  label,
  children,
  strong,
  align,
  numeric,
  cardHidden,
}: {
  /** Nome da coluna — exibido como rótulo no layout de card (mobile). */
  label: string;
  children?: React.ReactNode;
  /** Coluna principal (nome): destaque e largura total no mobile. */
  strong?: boolean;
  align?: "right";
  /** Dinheiro, datas, horários: algarismos alinhados. */
  numeric?: boolean;
  /** Só na tabela (some no card) — ex.: "Detalhes" quando a linha tem `RowLink`. */
  cardHidden?: boolean;
}) {
  const empty = children === null || children === undefined || children === "";
  return (
    <td
      data-label={label}
      className={cx(
        "@3xl:px-4 @3xl:py-3",
        strong ? "col-span-2 font-medium text-fg @3xl:col-auto" : "text-fg-muted",
        // Rótulo da coluna antes do valor, só no mobile (não no destaque nem nas ações).
        !strong && align !== "right" &&
          "before:block before:text-xs before:font-medium before:text-fg-subtle before:content-[attr(data-label)] @3xl:before:hidden",
        align === "right" && "col-span-2 @3xl:col-auto @3xl:text-right",
        numeric && "tabular",
        cardHidden && "hidden @3xl:table-cell",
      )}
    >
      {empty ? "—" : children}
    </td>
  );
}

/**
 * Link principal da linha (nome do registro): estica a área de clique para a linha inteira
 * (card no celular, linha na tabela) com um `::after` absoluto sobre o `<tr className="relative">`.
 */
export function RowLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={cx(rowLinkClass, "after:absolute after:inset-0 after:content-['']", className)}>
      {children}
    </Link>
  );
}
