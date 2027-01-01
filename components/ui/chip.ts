import { cx } from "./styles";

/** Filtro em forma de pílula (botão com `aria-pressed` ou link com `aria-current`). */
export const chipClass = (active: boolean) =>
  cx(
    "inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium outline-none sm:min-h-9 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
    active
      ? "border-primary bg-primary text-on-primary"
      : "border-line-strong bg-surface text-fg-muted hover:text-fg",
  );
