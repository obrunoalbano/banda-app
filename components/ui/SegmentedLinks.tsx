import Link from "next/link";
import { cx } from "./styles";

/**
 * Alternância entre visões da mesma lista (ex.: Próximos × Anteriores), como links (estado na URL).
 * A opção atual recebe `aria-current="page"`. Use acima da tabela, abaixo do FilterBar.
 */
export function SegmentedLinks({
  label,
  options,
}: {
  /** Nome acessível do grupo (ex.: "Período dos shows"). */
  label: string;
  options: { href: string; label: string; count?: number; current: boolean }[];
}) {
  return (
    <nav aria-label={label} className="mb-4">
      <ul className="inline-flex rounded-lg border border-line bg-surface-muted p-1">
        {options.map((o) => (
          <li key={o.href}>
            <Link
              href={o.href}
              aria-current={o.current ? "page" : undefined}
              className={cx(
                "flex h-10 items-center gap-1.5 rounded-md px-3 text-sm sm:h-8",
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
