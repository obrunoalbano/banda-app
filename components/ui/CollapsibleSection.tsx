"use client";

import { useId, useSyncExternalStore } from "react";
import { MoveDownIcon } from "./icons";
import { cx } from "./styles";

const STORAGE_KEY = "banda:collapsed";
const EVENT = "banda:collapsed-change";

/** Blocos recolhidos (cache do localStorage; sem storage, vale até recarregar a página). */
let collapsedIds: Set<string> | null = null;

function getCollapsed(): Set<string> {
  if (!collapsedIds) {
    collapsedIds = new Set();
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(value)) for (const v of value) if (typeof v === "string") collapsedIds.add(v);
    } catch {
      // Storage indisponível ou valor inválido: começa tudo aberto.
    }
  }
  return collapsedIds;
}

function setCollapsed(id: string, collapsed: boolean) {
  const ids = getCollapsed();
  if (collapsed) ids.add(id);
  else ids.delete(id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Sem storage (aba privada): fica só em memória.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    collapsedIds = null; // outra aba mudou: relê
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Bloco que a pessoa recolhe/expande clicando no título (telas de detalhe longas). O estado fica no
 * aparelho (localStorage) por `collapseId` — use um id por TIPO de bloco ("show:financeiro"), não por
 * registro, para valer em todas as páginas daquele tipo. No servidor e na 1ª pintura o bloco vem aberto.
 * As ações continuam visíveis com o bloco recolhido; a descrição só aparece aberto.
 */
export function CollapsibleSection({
  collapseId,
  title,
  titleAs: Title = "h2",
  description,
  actions,
  bare,
  muted,
  className,
  children,
}: {
  collapseId: string;
  title: React.ReactNode;
  titleAs?: "h2" | "h3";
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** Sem borda/fundo de card (seção solta na página, ex.: músicas). */
  bare?: boolean;
  muted?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const contentId = useId();
  const collapsed = useSyncExternalStore(
    subscribe,
    () => getCollapsed().has(collapseId),
    () => false,
  );

  return (
    <section
      className={cx(
        !bare && "rounded-lg border border-line p-4 sm:p-5",
        !bare && (muted ? "bg-surface-muted" : "bg-surface"),
        className,
      )}
    >
      <div className={cx("flex flex-wrap items-start justify-between gap-3", !collapsed && (bare ? "mb-3" : "mb-4"))}>
        <div className="min-w-0 flex-1">
          <Title className="text-base font-semibold text-fg">
            <button
              type="button"
              aria-expanded={!collapsed}
              aria-controls={contentId}
              onClick={() => setCollapsed(collapseId, !collapsed)}
              className="-mx-1 -my-0.5 flex min-h-9 max-w-full items-center gap-2 rounded-md px-1 py-0.5 text-left hover:bg-surface-sunken"
            >
              <MoveDownIcon
                className={cx("size-4 shrink-0 text-fg-subtle transition-transform", collapsed && "-rotate-90")}
                aria-hidden
              />
              <span className="min-w-0">{title}</span>
            </button>
          </Title>
          {description && !collapsed ? <p className="mt-1 text-sm text-fg-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <div id={contentId} hidden={collapsed}>
        {children}
      </div>
    </section>
  );
}
