"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { DropdownMenu, DropdownMenuLink, DropdownMenuSeparator } from "@/components/ui/DropdownMenu";
import { MarkAllReadIcon, NotificationIcon } from "@/components/ui/icons";
import { cx, menuItemClass } from "@/components/ui/styles";
import { formatRelative } from "@/lib/format";

export type BellNotification = {
  id: string;
  title: string;
  body: string | null;
  bandName: string | null;
  read: boolean;
  /** ISO */
  createdAt: string;
};

/** Mensagem do service worker (public/sw.js) quando chega um push com o app aberto. */
const SW_MESSAGE = "banda:notification";

/**
 * Sino do header: selo com as não lidas e menu com as mais recentes, "Marcar todas como lidas"
 * e "Ver todas" (/notificacoes). Atualiza sozinho quando chega um push com o app aberto, e mostra
 * o número no ícone do app instalado (App Badging API, onde existe).
 */
export function NotificationBell({ unread, recent }: { unread: number; recent: BellNotification[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === SW_MESSAGE) router.refresh();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    const nav = navigator as Navigator & {
      setAppBadge?: (n: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (unread > 0) nav.setAppBadge?.(unread).catch(() => undefined);
    else nav.clearAppBadge?.().catch(() => undefined);
  }, [unread]);

  function markAllRead() {
    startTransition(async () => {
      await fetch("/api/notifications/read-all", { method: "POST" }).catch(() => undefined);
      router.refresh();
    });
  }

  const label = unread ? `Notificações: ${unread} não ${unread === 1 ? "lida" : "lidas"}` : "Notificações";
  const now = new Date();

  return (
    <DropdownMenu
      align="end"
      label={label}
      panelClassName="w-80 sm:w-96"
      triggerClassName="relative flex size-11 items-center justify-center rounded-full text-fg-muted outline-none hover:bg-surface-sunken hover:text-fg sm:size-9 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      trigger={
        <>
          <NotificationIcon className="size-5" aria-hidden />
          {unread ? (
            <span
              aria-hidden
              className="tabular absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-on-danger sm:right-0 sm:top-0"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </>
      }
    >
      <div role="presentation" className="flex items-center justify-between gap-2 px-2.5 pb-1.5 pt-1">
        <p className="text-sm font-semibold text-fg">Notificações</p>
        {unread ? (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation(); // mantém o menu aberto mostrando o resultado
              markAllRead();
            }}
            disabled={pending}
            className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-fg-muted hover:bg-surface-sunken hover:text-fg disabled:opacity-60"
          >
            <MarkAllReadIcon className="size-3.5" aria-hidden />
            Marcar todas como lidas
          </button>
        ) : null}
      </div>
      <DropdownMenuSeparator />
      {recent.length ? (
        <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
          {recent.map((n) => (
            // <a> (não Link): /abrir é uma rota que marca como lida e redireciona; a navegação
            // completa recarrega o header com o selo atualizado.
            <a
              key={n.id}
              href={`/notificacoes/${n.id}/abrir`}
              role="menuitem"
              tabIndex={-1}
              className={cx(menuItemClass, "items-start")}
            >
              <span
                aria-hidden
                className={cx("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={cx("text-sm leading-snug", n.read ? "text-fg-muted" : "font-semibold text-fg")}>
                  {n.title}
                  {n.read ? null : <span className="sr-only"> (não lida)</span>}
                </span>
                {n.body ? <span className="line-clamp-2 text-xs text-fg-muted">{n.body}</span> : null}
                <span className="text-xs text-fg-subtle">
                  {[n.bandName, formatRelative(new Date(n.createdAt), now)].filter(Boolean).join(" · ")}
                </span>
              </span>
            </a>
          ))}
        </div>
      ) : (
        <p className="px-2.5 py-6 text-center text-sm text-fg-muted">Nenhuma notificação por enquanto.</p>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuLink href="/notificacoes">Ver todas as notificações</DropdownMenuLink>
    </DropdownMenu>
  );
}
