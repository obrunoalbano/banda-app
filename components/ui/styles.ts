/**
 * Receitas de classes do design system (docs/design-system.md).
 *
 * Só usam tokens semânticos de app/globals.css — nunca paleta crua (zinc-500…) nem `dark:`.
 * Prefira os componentes (Button, Badge, Card…); use estas constantes só onde um componente
 * não cabe (ex.: <Link> estilizado como botão dentro de texto).
 */

/** Junta classes ignorando valores falsy. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/* ── Controles de formulário ─────────────────────────────────────────────── */

export const inputClass =
  "w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-fg shadow-sm placeholder:text-fg-subtle focus:border-focus focus:outline-none focus:ring-1 focus:ring-focus disabled:cursor-not-allowed disabled:opacity-60";

// No celular fica em 16px: abaixo disso o Safari do iPhone dá zoom na página ao focar o campo.
export const inputSmClass = `${inputClass} text-base sm:text-sm`;

export const labelClass = "text-sm font-medium text-fg";

export const hintClass = "text-xs text-fg-subtle";

/* ── Botões ─────────────────────────────────────────────────────────────── */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-solid";
export type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-surface-sunken",
  ghost: "text-fg-muted hover:bg-surface-sunken hover:text-fg",
  danger: "border border-danger-line bg-danger-bg text-danger-fg hover:border-danger",
  "danger-solid": "bg-danger text-on-danger hover:bg-danger-hover",
};

/**
 * Alturas (desktop): sm 32px (tabelas/toolbars), md 40px (padrão), lg 48px (CTAs da landing).
 * No celular (< sm) md vira 44px e sm 40px: área de toque recomendada (Apple/Google ≥ 44px;
 * WCAG 2.2 ≥ 24px).
 */
const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-10 px-3 text-sm sm:h-8",
  md: "h-11 px-4 text-sm sm:h-10",
  lg: "h-12 px-6 text-base",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return cx(buttonBase, buttonVariants[variant], buttonSizes[size]);
}

/** Botão só com ícone (quadrado). Sempre com `aria-label`. */
export function iconButtonClass(size: ButtonSize = "md"): string {
  // Mesma regra dos botões: maior no celular para o toque.
  const box: Record<ButtonSize, string> = { sm: "size-10 sm:size-8", md: "size-11 sm:size-10", lg: "size-12" };
  return cx(buttonBase, buttonVariants.ghost, box[size]);
}

/* ── Texto e links ──────────────────────────────────────────────────────── */

/** Item de menu suspenso (`DropdownMenu`): link ou botão em linha, com ícone à esquerda. */
export const menuItemClass =
  "flex w-full items-center gap-2.5 rounded-md px-2.5 py-3 text-left text-sm text-fg outline-none sm:py-2 hover:bg-surface-sunken focus-visible:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-focus";

/**
 * Link inline em texto corrido / tabelas. `py-1` aumenta a área de clique (num link inline o
 * padding não muda a altura da linha): ≥ 24px, o mínimo da WCAG 2.2 para alvos de toque.
 */
export const linkClass = "py-1 font-medium text-fg underline underline-offset-2 hover:no-underline";

/** Link do nome do item numa listagem (linha da tabela/card): sem sublinhado até o hover. */
export const rowLinkClass = "py-1 hover:underline";

/** Link discreto (ex.: "← Voltar"). `py-1`: área de clique ≥ 24px (ver `linkClass`). */
export const subtleLinkClass = "py-1 text-sm text-fg-subtle hover:text-fg";

/* ── Layout ─────────────────────────────────────────────────────────────── */

/** Container padrão de página do dashboard (largura máx. 5xl). */
export const containerClass = "mx-auto w-full max-w-5xl px-4 py-8";

/** Container largo (quadros com colunas, ex.: Fluxo de contatos). */
export const containerWideClass = "mx-auto w-full max-w-7xl px-4 py-8";

/** Container estreito (formulários longos de leitura, ex.: detalhe de contato). */
export const containerNarrowClass = "mx-auto w-full max-w-3xl px-4 py-8";

/* ── Tons de feedback (Badge, Alert, Callout) ───────────────────────────── */

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export const toneClass: Record<Tone, string> = {
  neutral: "bg-neutral-bg text-neutral-fg border-neutral-line",
  info: "bg-info-bg text-info-fg border-info-line",
  success: "bg-success-bg text-success-fg border-success-line",
  warning: "bg-warning-bg text-warning-fg border-warning-line",
  danger: "bg-danger-bg text-danger-fg border-danger-line",
};
