import { PlanNotice } from "@/components/plan/PlanNotice";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { AddIcon, EditIcon, OutreachIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass, linkClass } from "@/components/ui/styles";
import { fieldList, fillOutreach, OUTREACH_LIMITS, pendingFields } from "@/lib/outreach";
import { getOutreachBandValues, getOutreachMessages } from "@/lib/outreach-query";
import { enabledOutreachIds } from "@/lib/plan-query";
import { FREE_LIMITS } from "@/lib/plans";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Abordagem" };

export default async function AbordagemPage() {
  const { bandId, access, plan } = await requireBandModule("marketing");
  const canEdit = canAccess(access, "marketing", "edit");
  const [messages, band, enabled] = await Promise.all([
    getOutreachMessages(bandId),
    getOutreachBandValues(bandId),
    enabledOutreachIds(bandId, plan),
  ]);
  const full = !plan.isPro && messages.length >= FREE_LIMITS.outreachMessages;

  return (
    <div className={containerNarrowClass}>
      <PageHeader
        title="Abordagem"
        description={
          !plan.isPro ? (
            "Mensagens para o primeiro contato com casas de show. Copie e envie pelo WhatsApp ou por email."
          ) : (
          <>
            Mensagens para o primeiro contato com casas de show. Escolha uma no{" "}
            <Link href="/fluxo" className={linkClass}>
              Fluxo de contatos
            </Link>{" "}
            para copiar ou abrir direto no WhatsApp da casa.
          </>
          )
        }
        actions={
          canEdit && !full ? (
            <ButtonLink href="/abordagem/nova" icon={AddIcon}>
              Nova abordagem
            </ButtonLink>
          ) : null
        }
      />
      {canEdit && full ? (
        <PlanNotice className="mb-4">
          {messages.length > FREE_LIMITS.outreachMessages
            ? `No plano Grátis, a banda usa ${FREE_LIMITS.outreachMessages} abordagens. As outras ficam guardadas.`
            : `A banda já tem as ${FREE_LIMITS.outreachMessages} abordagens do plano Grátis. No Pro, são até ${OUTREACH_LIMITS.perBand}.`}
        </PlanNotice>
      ) : null}
      {messages.length === 0 ? (
        <EmptyState
          icon={OutreachIcon}
          title="Nenhuma abordagem ainda"
          description="Crie uma mensagem e use com todas as casas: o nome e a cidade são preenchidos sozinhos."
          action={canEdit ? { href: "/abordagem/nova", label: "Criar abordagem", primary: true } : undefined}
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {messages.map((m) => {
            const text = fillOutreach(m.body, band);
            const pending = pendingFields(text);
            if (enabled && !enabled.has(m.id)) {
              return (
                <li key={m.id}>
                  <Card muted title={m.name} actions={<Badge>Guardada</Badge>}>
                    <p className="line-clamp-2 break-words text-sm text-fg-muted">{text}</p>
                    {canEdit ? (
                      <Link href={`/abordagem/${m.id}/editar`} className={`${linkClass} mt-2 inline-block text-sm`}>
                        Abrir
                      </Link>
                    ) : null}
                  </Card>
                </li>
              );
            }
            return (
              <li key={m.id}>
                <Card
                  title={m.name}
                  actions={
                    <>
                      <CopyButton text={text} variant="secondary" />
                      {canEdit ? (
                        <ButtonLink href={`/abordagem/${m.id}/editar`} variant="secondary" size="sm" icon={EditIcon}>
                          Alterar
                        </ButtonLink>
                      ) : null}
                    </>
                  }
                >
                  <p className="whitespace-pre-wrap break-words text-sm text-fg">{text}</p>
                  {pending.length ? (
                    <p className="mt-3 text-xs text-fg-subtle">
                      Ao copiar daqui, troque {fieldList(pending)} antes de enviar.
                    </p>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
