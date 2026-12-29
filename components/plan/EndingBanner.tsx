"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { DealIcon, EpkIcon, FinanceIcon } from "@/components/ui/icons";
import { PLAN_NOTICE_COOKIE } from "@/lib/plans";
import { useState } from "react";

const ICONS = { split: FinanceIcon, deals: DealIcon, epk: EpkIcon };

/**
 * Início, nos últimos dias do Pro (só para quem administra). "Agora não" esconde até o dia seguinte;
 * fica num cookie para o servidor já não desenhar o aviso.
 */
export function EndingBanner({
  title,
  text,
  done,
  dismissValue,
}: {
  title: string;
  text: string;
  /** O que a banda já fez com o Pro. */
  done: { icon: keyof typeof ICONS; strong?: string; label: string }[];
  /** `<bandId>:<dia>` */
  dismissValue: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <section aria-label={title} className="mb-6 rounded-lg border border-line-strong bg-surface-muted p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-xl">
          <h2 className="text-base font-semibold text-fg">{title}</h2>
          <p className="mt-1 text-sm text-fg-muted">{text}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <ButtonLink href="/banda/plano" variant="secondary">
            Ver planos
          </ButtonLink>
          <Button
            variant="ghost"
            onClick={() => {
              document.cookie = `${PLAN_NOTICE_COOKIE}=${dismissValue}; path=/; max-age=172800; samesite=lax`;
              setHidden(true);
            }}
          >
            Agora não
          </Button>
        </div>
      </div>
      {done.length ? (
        <ul className="mt-4 flex flex-col gap-2 border-t border-line pt-3 text-sm text-fg sm:flex-row sm:flex-wrap sm:gap-x-6">
          {done.map(({ icon, strong, label }) => {
            const DoneIcon = ICONS[icon];
            return (
              <li key={icon} className="flex items-center gap-2">
                <DoneIcon className="size-4 shrink-0 text-fg-subtle" aria-hidden />
                <span>
                  {strong ? <strong className="tabular font-semibold">{strong}</strong> : null} {label}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
