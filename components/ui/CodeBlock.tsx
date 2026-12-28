import { CopyButton } from "./CopyButton";
import { cx } from "./styles";

/** Bloco de código/valor técnico (URL, token, exemplo) com botão de copiar opcional. */
export function CodeBlock({
  label,
  children,
  copyable,
  wrap,
}: {
  label?: string;
  /** Conteúdo em texto puro. */
  children: string;
  copyable?: boolean;
  /** Quebra linhas longas (exemplos de código) em vez de rolar. */
  wrap?: boolean;
}) {
  return (
    <div>
      {label || copyable ? (
        <div className="mb-1 flex items-center justify-between gap-2">
          {label ? <span className="text-xs font-medium text-fg-subtle">{label}</span> : <span />}
          {copyable ? <CopyButton text={children} /> : null}
        </div>
      ) : null}
      <pre
        className={cx(
          "overflow-x-auto rounded-md border border-line bg-surface-sunken px-3 py-2 font-mono text-xs text-fg",
          wrap && "whitespace-pre-wrap break-all",
        )}
      >
        {children}
      </pre>
    </div>
  );
}
