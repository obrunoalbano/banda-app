import Link from "next/link";
import { cx } from "./styles";

/**
 * Alternância entre visões da mesma lista (ex.: Próximos × Anteriores), como links (estado na URL).
 * Também escolhe entre telas irmãs (login: Músico × Contratante), com `fullWidth`.
 * A opção atual recebe `aria-current="page"`. Use acima da tabela, abaixo do FilterBar.
 */
export function SegmentedLinks({
  label,
  options,
  fullWidth = false,
}: {
  /** Nome acessível do grupo (ex.: "Período dos shows"). */
  label: string;
  options: { href: string; label: string; count?: number; current: boolean }[];
  /** Ocupa a largura toda, com opções do mesmo tamanho. */
  fullWidth?: boolean;
}) {
  return (
    <nav aria-label={label} className={fullWidth ? undefined : "mb-4"}>
      <ul className={cx("rounded-lg border border-line bg-surface-muted p-1", fullWidth ? "flex" : "inline-flex")}>
        {options.map((o) => (
          <li key={o.href} className={fullWidth ? "flex-1" : undefined}>
            <Link
              href={o.href}
              aria-current={o.current ? "page" : undefined}
              className={cx(
                "flex h-10 items-center gap-1.5 rounded-md px-3 text-sm",
                fullWidth ? "justify-center" : "sm:h-8",
                o.current ? "bg-surface font-medium text-fg shadow-sm" : "text-fg-muted hover:text-fg",
              )}
            >
              {o.label}
              {o.count !== undefined ? <span className="tabular text-xs text-fg-subtle">{o.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
