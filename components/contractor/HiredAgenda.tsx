"use client";

import { HireForm, type HireValues } from "@/components/contractor/HireForm";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { NextIcon, PrevIcon, ShowIcon } from "@/components/ui/icons";
import { cx, iconButtonClass } from "@/components/ui/styles";
import { showToast } from "@/components/ui/Toast";
import { addMonths, capitalize, hoursLabel, monthDays } from "@/lib/contractor-requests";
import { dateParts, monthLabel } from "@/lib/format";
import { formatCents } from "@/lib/money";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type HiredShow = { id: string; bandName: string; eventType: string } & HireValues;

const WEEKDAYS = [
  ["D", "Domingo"],
  ["S", "Segunda"],
  ["T", "Terça"],
  ["Q", "Quarta"],
  ["Q", "Quinta"],
  ["S", "Sexta"],
  ["S", "Sábado"],
] as const;

const monthTitle = (month: string) => `${monthLabel(Number(month.slice(5)))} de ${month.slice(0, 4)}`;
const countLabel = (n: number) => (n === 1 ? "1 show contratado" : `${n} shows contratados`);

/** Shows do mesmo mês, na ordem recebida. */
function byMonth(shows: HiredShow[]): { month: string; shows: HiredShow[] }[] {
  const months = new Map<string, HiredShow[]>();
  for (const s of shows) months.set(s.date.slice(0, 7), [...(months.get(s.date.slice(0, 7)) ?? []), s]);
  return [...months].map(([month, list]) => ({ month, shows: list }));
}

/** Agenda do contratante: calendário do mês (toque no dia filtra) e lista por mês. */
export function HiredAgenda({ shows, today, day }: { shows: HiredShow[]; today: string; day: string }) {
  const upcoming = shows.filter((s) => s.date >= today);
  const past = shows.filter((s) => s.date < today).reverse();
  const [selected, setSelected] = useState(day);
  const [month, setMonth] = useState((day || upcoming[0]?.date || today).slice(0, 7));
  const byDay = new Map<string, HiredShow[]>();
  for (const s of shows) byDay.set(s.date, [...(byDay.get(s.date) ?? []), s]);

  const listed = selected ? (byDay.get(selected) ?? []) : upcoming;
  const go = (delta: number) => {
    setMonth(addMonths(month, delta));
    setSelected("");
  };

  return (
    <div className="grid items-start gap-6 md:grid-cols-[20rem_minmax(0,1fr)] md:gap-8">
      <section aria-label="Calendário" className="rounded-lg border border-line bg-surface p-4">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" aria-label="Mês anterior" onClick={() => go(-1)} className={iconButtonClass()}>
            <PrevIcon className="size-4" aria-hidden />
          </button>
          <h2 className="text-base font-semibold text-fg" aria-live="polite">
            {monthTitle(month)}
          </h2>
          <button type="button" aria-label="Próximo mês" onClick={() => go(1)} className={iconButtonClass()}>
            <NextIcon className="size-4" aria-hidden />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center text-sm">
          {WEEKDAYS.map(([letter, name]) => (
            <abbr key={name} title={name} className="py-2 text-xs text-fg-subtle no-underline">
              {letter}
            </abbr>
          ))}
          {monthDays(month).map((ymd, i) => {
            if (!ymd) return <span key={`vazio-${i}`} />;
            const dayShows = byDay.get(ymd);
            const number = Number(ymd.slice(8));
            if (!dayShows) {
              return (
                <span
                  key={ymd}
                  className={cx(
                    "tabular mx-auto flex size-10 items-center justify-center",
                    ymd === today ? "font-semibold text-fg underline underline-offset-4" : "text-fg-muted",
                  )}
                >
                  {number}
                </span>
              );
            }
            const active = ymd === selected;
            return (
              <button
                key={ymd}
                type="button"
                aria-pressed={active}
                aria-label={`${dateParts(ymd).long}: ${dayShows.map((s) => s.bandName).join(", ")}`}
                onClick={() => setSelected(active ? "" : ymd)}
                className={cx(
                  "tabular mx-auto flex size-10 items-center justify-center rounded-full bg-primary font-semibold text-on-primary outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
                  active && "ring-2 ring-focus ring-offset-2 ring-offset-surface",
                )}
              >
                {number}
              </button>
            );
          })}
        </div>
      </section>

      <div className="min-w-0">
        <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-3">
          <p className="tabular text-sm text-fg-muted" aria-live="polite">
            {listed.length ? countLabel(listed.length) : null}
          </p>
          {selected ? (
            <Button variant="secondary" size="sm" onClick={() => setSelected("")}>
              Ver todos
            </Button>
          ) : null}
        </div>
        {listed.length ? (
          <Months shows={listed} />
        ) : (
          <EmptyState
            icon={ShowIcon}
            title="Nenhum show contratado"
            description="Marque um pedido como contratado e ele aparece aqui."
            action={{ href: "/contratante/pedidos", label: "Ver meus pedidos" }}
          />
        )}
        {!selected && past.length ? (
          <details className="mt-6">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-fg-muted hover:text-fg">
              Shows que já aconteceram ({past.length})
            </summary>
            <div className="mt-3">
              <Months shows={past} />
            </div>
          </details>
        ) : null}
      </div>
    </div>
  );
}

function Months({ shows }: { shows: HiredShow[] }) {
  return (
    <div className="flex flex-col gap-6">
      {byMonth(shows).map((m) => (
        <section key={m.month}>
          <h2 className="mb-2.5 text-base font-semibold text-fg">{monthTitle(m.month)}</h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {m.shows.map((show) => (
              <ShowItem key={show.id} show={show} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ShowItem({ show }: { show: HiredShow }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const { weekday, day } = dateParts(show.date);

  async function takeOut(): Promise<string | null> {
    const res = await fetch(`/api/contractor/requests/${show.id}/hire`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) return "Não foi possível tirar da agenda. Tente novamente.";
    showToast("Show fora da agenda. O pedido voltou a ficar em aberto.");
    router.refresh();
    return null;
  }

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start gap-4 sm:gap-6">
        <div className="tabular flex w-13 shrink-0 flex-col items-center rounded-lg border border-line bg-surface-muted py-2 leading-tight">
          <span className="text-xs text-fg-subtle">{capitalize(weekday)}</span>
          <span className="text-xl font-semibold text-fg">{day}</span>
        </div>
        <div className="min-w-0 flex-1 text-sm">
          <h3 className="break-words text-base font-semibold text-fg">{show.bandName}</h3>
          <p className="text-fg">
            {hoursLabel(show.startTime, show.endTime || null)}, {show.eventType.toLocaleLowerCase("pt-BR")}
          </p>
          <p className="break-words text-fg-muted">{show.place}</p>
          <p className="tabular text-fg-muted">
            {show.valueCents === null ? "Valor não informado" : `Valor combinado: ${formatCents(show.valueCents)}`}
          </p>
        </div>
        {editing ? null : (
          <Button variant="secondary" onClick={() => setEditing(true)} aria-label={`Alterar o show de ${show.bandName}`}>
            Alterar
          </Button>
        )}
      </div>
      {editing ? (
        <HireForm
          requestId={show.id}
          initial={show}
          submitLabel="Salvar alterações"
          onCancel={() => setEditing(false)}
          onDone={() => {
            setEditing(false);
            showToast("Show atualizado.");
            router.refresh();
          }}
          extra={
            <ConfirmButton
              label="Tirar da agenda"
              variant="ghost"
              title={`Tirar o show de ${show.bandName} da agenda?`}
              description="O pedido volta para a lista como em aberto e o que ficou combinado é apagado. A banda não é avisada. Sem outro show já feito com ela, sua avaliação sai do EPK."
              confirmLabel="Tirar da agenda"
              tone="danger"
              onConfirm={takeOut}
            />
          }
        />
      ) : null}
    </li>
  );
}
