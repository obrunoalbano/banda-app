import { CollapsibleSection } from "./CollapsibleSection";
import { cx } from "./styles";

type CardProps = {
  /** Título da seção (<h2> por padrão). */
  title?: React.ReactNode;
  /** Nível do título quando o card está dentro de uma seção com <h2> próprio. */
  titleAs?: "h2" | "h3";
  description?: React.ReactNode;
  /** Ações à direita do título. */
  actions?: React.ReactNode;
  /** `muted` = fundo levemente acinzentado (barras de filtro, áreas secundárias). */
  muted?: boolean;
  /**
   * Torna o bloco recolhível pelo título (telas de detalhe longas). Id por TIPO de bloco
   * ("show:financeiro"): o estado fica salvo no aparelho e vale para todos os registros. Exige `title`.
   */
  collapseId?: string;
  className?: string;
  children: React.ReactNode;
};

/** Contêiner de seção: borda + raio lg + padding. Agrupa conteúdo relacionado. */
export function Card({
  title,
  titleAs: Title = "h2",
  description,
  actions,
  muted,
  collapseId,
  className,
  children,
}: CardProps) {
  if (collapseId && title) {
    return (
      <CollapsibleSection
        collapseId={collapseId}
        title={title}
        titleAs={Title}
        description={description}
        actions={actions}
        muted={muted}
        className={className}
      >
        {children}
      </CollapsibleSection>
    );
  }
  return (
    <section
      className={cx("rounded-lg border border-line p-4 sm:p-5", muted ? "bg-surface-muted" : "bg-surface", className)}
    >
      {title || actions ? (
        <div className={cx("flex flex-wrap items-start justify-between gap-3", children ? "mb-4" : null)}>
          <div className="min-w-0">
            {title ? <Title className="text-base font-semibold text-fg">{title}</Title> : null}
            {description ? <p className="mt-1 text-sm text-fg-muted">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
