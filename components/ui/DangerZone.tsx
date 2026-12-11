/**
 * Ação destrutiva no FIM da página de detalhe (fora do cabeçalho, longe de "Alterar").
 * Filho: normalmente `<ConfirmDeleteButton>`.
 */
export function DangerZone({
  title,
  description,
  children,
}: {
  /** Ex.: "Remover show". */
  title: string;
  /** Consequência em uma frase (ex.: "Os lançamentos do show ficam sem show vinculado."). */
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby="zona-remover"
      className="mt-10 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h2 id="zona-remover" className="text-sm font-semibold text-fg">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-fg-muted">{description ?? "Esta ação não pode ser desfeita."}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </section>
  );
}
