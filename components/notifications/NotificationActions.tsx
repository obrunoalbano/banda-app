"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { MarkAllReadIcon, MarkReadIcon, MarkUnreadIcon } from "@/components/ui/icons";
import { cx, iconButtonClass } from "@/components/ui/styles";

/** Alterna lida/não lida de uma notificação (botão com ícone; fica acima do link da linha). */
export function NotificationReadToggle({ id, read }: { id: string; read: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const label = read ? "Marcar como não lida" : "Marcar como lida";
  const Icon = read ? MarkUnreadIcon : MarkReadIcon;
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await fetch(`/api/notifications/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ read: !read }),
          }).catch(() => undefined);
          router.refresh();
        })
      }
      className={cx(iconButtonClass("md"), "relative z-10 shrink-0 disabled:opacity-60")}
    >
      <Icon aria-hidden />
    </button>
  );
}

export function MarkAllReadButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      icon={MarkAllReadIcon}
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          await fetch("/api/notifications/read-all", { method: "POST" }).catch(() => undefined);
          router.refresh();
        })
      }
    >
      Marcar todas como lidas
    </Button>
  );
}
