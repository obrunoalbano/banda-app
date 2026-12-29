"use client";

import { SubscribeButton } from "@/components/plan/SubscribeButton";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CheckIcon, LockIcon } from "@/components/ui/icons";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import type { SubscribeState } from "@/lib/billing";
import { formatCents } from "@/lib/money";
import { FREE_LIMITS, PLAN_PRICE } from "@/lib/plans";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

function Points({ items, locked }: { items: string[]; locked?: boolean }) {
  const Icon = locked ? LockIcon : CheckIcon;
  return (
    <ul className={`flex flex-col gap-2 text-sm ${locked ? "text-fg-muted" : "text-fg"}`}>
      {items.map((t) => (
        <li key={t} className="flex items-start gap-2">
          <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

/** Fim do Pro: continuar no Grátis (escolhendo os repertórios, se passar do limite) ou assinar. */
export function PlanEndChoice({
  bandName,
  title,
  same,
  stored,
  keeps,
  repertoires,
  subscribe,
}: {
  bandName: string;
  title: string;
  /** O que fica igual no Grátis. */
  same: string[];
  /** O que fica guardado até assinar. */
  stored: string[];
  /** O que continua com o Pro. */
  keeps: string[];
  repertoires: { id: string; name: string; songs: number }[];
  subscribe: SubscribeState;
}) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();
  const max = FREE_LIMITS.repertoires;
  const mustPick = repertoires.length > max;
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(() => repertoires.slice(0, max).map((r) => r.id));
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (picking) headingRef.current?.focus();
  }, [picking]);

  async function stayFree() {
    if (!(await submit("/api/band/plan/free", "POST", { repertoireIds: mustPick ? picked : [] }))) return;
    showToast(`A banda ${bandName} está no Grátis.`);
    router.replace("/inicio");
    router.refresh();
  }

  if (picking) {
    const full = picked.length === max;
    return (
      <div className="max-w-xl">
        <h1 ref={headingRef} tabIndex={-1} className="text-balance text-2xl font-semibold tracking-tight text-fg outline-none">
          Quais {max} repertórios você quer continuar editando?
        </h1>
        <p className="mt-2 text-fg-muted">
          Os outros continuam abrindo nos shows e ensaios, só para leitura. Depois de confirmar, a escolha não muda.
        </p>
        <fieldset className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
          <legend className="sr-only">Repertórios</legend>
          {repertoires.map((r) => {
            const on = picked.includes(r.id);
            return (
              <label
                key={r.id}
                className={`flex min-h-14 items-center gap-3 px-4 py-3 text-sm ${!on && full ? "opacity-60" : "cursor-pointer"}`}
              >
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={on}
                  disabled={!on && full}
                  onChange={() => setPicked((p) => (on ? p.filter((id) => id !== r.id) : [...p, r.id]))}
                />
                <span className="min-w-0">
                  <span className="block break-words font-medium text-fg">{r.name}</span>
                  <span className="block text-xs text-fg-subtle">
                    {r.songs} {r.songs === 1 ? "música" : "músicas"}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <p className="mt-3 text-sm text-fg-muted" aria-live="polite">
          {full ? `${max} de ${max} escolhidos. Para trocar, desmarque um.` : `${picked.length} de ${max} escolhidos`}
        </p>
        {error ? <Alert className="mt-4">{error}</Alert> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button loading={loading} disabled={!full} onClick={() => void stayFree()}>
            Confirmar
          </Button>
          <Button variant="ghost" disabled={loading} onClick={() => setPicking(false)}>
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{title}</h1>
      <p className="mt-2 text-fg-muted">Escolha como a banda {bandName} continua. Nada do que vocês criaram foi apagado.</p>
      {error ? <Alert className="mt-4">{error}</Alert> : null}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <section className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-5 sm:p-6 max-md:order-last">
          <h2 className="text-lg font-semibold text-fg">Continuar no Grátis</h2>
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-medium text-fg">Fica igual</h3>
            <Points items={same} />
          </div>
          {stored.length ? (
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-medium text-fg">Fica guardado até assinar</h3>
              <Points items={stored} locked />
            </div>
          ) : null}
          <Button
            variant="secondary"
            className="mt-auto w-full"
            loading={loading}
            onClick={() => (mustPick ? setPicking(true) : void stayFree())}
          >
            Continuar no Grátis
          </Button>
        </section>
        <section className="flex flex-col gap-5 rounded-lg border-2 border-primary bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-fg">Assinar o Pro</h2>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="tabular text-3xl font-semibold tracking-tight text-fg">
              {formatCents(PLAN_PRICE.monthlyCents)}
            </span>
            <span className="text-sm text-fg-muted">por mês, para a banda toda</span>
          </p>
          <p className="text-sm text-fg-muted">Tudo volta a funcionar como no Pro.</p>
          <Points items={keeps} />
          <div className="mt-auto flex flex-col gap-2">
            <SubscribeButton isAdmin state={subscribe} fullWidth />
            <ButtonLink href="/banda/plano" variant="ghost" className="w-full">
              Comparar os planos
            </ButtonLink>
          </div>
        </section>
      </div>
    </>
  );
}
