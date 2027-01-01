"use client";

import { HireForm } from "@/components/contractor/HireForm";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { openRequestsLabel, type RequestGroup, type RequestItem } from "@/lib/contractor-requests";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const REMOVE_NOTE = "A banda continua com o contato que recebeu.";

async function setRemoved(ids: string[], removed: boolean): Promise<string | null> {
  const res = await fetch("/api/contractor/requests", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, removed }),
  }).catch(() => null);
  if (res?.ok) return null;
  const data = res ? await res.json().catch(() => ({})) : {};
  return typeof data.error === "string" ? data.error : "Não foi possível concluir. Tente novamente.";
}

/** Pedidos agrupados por data e evento: contratar, remover (com desfazer) e limpar o resto da data fechada. */
export function RequestList({ groups }: { groups: RequestGroup[] }) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const [hiring, setHiring] = useState<string | null>(null);
  const [removedNow, setRemovedNow] = useState<{ ids: string[]; text: string } | null>(null);

  async function remove(items: RequestItem[]) {
    const message = await setRemoved(
      items.map((i) => i.id),
      true,
    );
    if (message) return message;
    setRemovedNow({
      ids: items.map((i) => i.id),
      text: items.length === 1 ? `Pedido para ${items[0].bandName} removido.` : `${items.length} pedidos removidos.`,
    });
    router.refresh();
    return null;
  }

  async function undo() {
    if (!removedNow) return;
    if (!(await submit("/api/contractor/requests", "PATCH", { ids: removedNow.ids, removed: false }))) return;
    setRemovedNow(null);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {removedNow ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface-muted px-4 py-3 text-sm text-fg"
        >
          {removedNow.text}
          <Button variant="secondary" size="sm" onClick={() => void undo()} loading={loading}>
            Desfazer
          </Button>
        </div>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}

      {groups.map((group) => {
        const open = group.items.filter((i) => !i.hired);
        return (
          <section key={group.key} className="overflow-hidden rounded-lg border border-line bg-surface">
            <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line bg-surface-muted px-4 py-4 sm:px-5">
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="tabular text-base font-semibold text-fg">{group.dateLabel}</h2>
                <p className="mt-0.5 break-words text-sm text-fg-muted">{group.eventLabel}</p>
                {group.message ? (
                  <p className="mt-2 whitespace-pre-line break-words text-sm text-fg">{group.message}</p>
                ) : null}
              </div>
              {group.closedWith ? (
                <Badge tone="success">Data fechada</Badge>
              ) : (
                <Badge>{group.past ? "Data já passou" : openRequestsLabel(group.openCount)}</Badge>
              )}
            </header>
            <ul className="divide-y divide-line">
              {group.items.map((item) => (
                <li key={item.id} className="px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                    <div className="min-w-0">
                      <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-fg">
                        {item.bandSlug ? (
                          <Link
                            href={`/contratante/bandas/${item.bandSlug}`}
                            className="break-words underline-offset-2 hover:underline"
                          >
                            {item.bandName}
                          </Link>
                        ) : (
                          <span className="break-words">{item.bandName}</span>
                        )}
                        {item.hired ? <Badge tone="success">Contratado</Badge> : null}
                      </h3>
                      <p className="tabular mt-0.5 text-xs text-fg-subtle">Enviado {item.sentLabel}</p>
                    </div>
                    {item.hired ? (
                      <ButtonLink href={`/contratante/agenda?dia=${item.hiredDate}`} variant="secondary">
                        Ver na agenda
                      </ButtonLink>
                    ) : hiring === item.id ? null : (
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={() => setHiring(item.id)}>
                          Marcar como contratado
                        </Button>
                        <ConfirmButton
                          label="Remover"
                          variant="ghost"
                          title={`Remover o pedido para ${item.bandName}?`}
                          description={`Ele sai da sua lista. ${REMOVE_NOTE}`}
                          confirmLabel="Remover"
                          tone="danger"
                          onConfirm={() => remove([item])}
                        />
                      </div>
                    )}
                  </div>
                  {item.message ? (
                    <p className="mt-2 whitespace-pre-line break-words text-sm text-fg">{item.message}</p>
                  ) : null}
                  {hiring === item.id ? (
                    <HireForm
                      requestId={item.id}
                      initial={{ ...group.defaults, startTime: "", endTime: "", valueCents: null }}
                      submitLabel="Adicionar à agenda"
                      onCancel={() => setHiring(null)}
                      onDone={() => {
                        setHiring(null);
                        showToast(`${item.bandName} está na agenda e em Bandas contratadas.`);
                        router.refresh();
                      }}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
            {group.closedWith && open.length ? (
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-muted px-4 py-3 text-sm text-fg sm:px-5">
                Esta data já está fechada com {group.closedWith}.
                <ConfirmButton
                  label={open.length === 1 ? "Remover o outro pedido" : `Remover os outros ${open.length} pedidos`}
                  title={open.length === 1 ? "Remover o outro pedido?" : `Remover os outros ${open.length} pedidos?`}
                  description={
                    open.length === 1
                      ? `Ele sai da sua lista. ${REMOVE_NOTE}`
                      : "Eles saem da sua lista. As bandas continuam com o contato que receberam."
                  }
                  confirmLabel="Remover"
                  tone="danger"
                  onConfirm={() => remove(open)}
                />
              </footer>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
