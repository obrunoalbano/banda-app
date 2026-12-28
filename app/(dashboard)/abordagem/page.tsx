import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { AddIcon, EditIcon, OutreachIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { containerNarrowClass, linkClass } from "@/components/ui/styles";
import { fieldList, fillOutreach, pendingFields } from "@/lib/outreach";
import { getOutreachBandValues, getOutreachMessages } from "@/lib/outreach-query";
import { canAccess } from "@/lib/permissions";
import { requireBandModule } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Abordagem" };

export default async function AbordagemPage() {
  const { bandId, access } = await requireBandModule("marketing");
  const canEdit = canAccess(access, "marketing", "edit");
  const [messages, band] = await Promise.all([getOutreachMessages(bandId), getOutreachBandValues(bandId)]);

  return (
    <div className={containerNarrowClass}>
      <PageHeader
        title="Abordagem"
        description={
          <>
            Mensagens para o primeiro contato com casas de show. Escolha uma no{" "}
            <Link href="/fluxo" className={linkClass}>
              Fluxo de contatos
            </Link>{" "}
            para copiar ou abrir direto no WhatsApp da casa.
          </>
        }
        actions={
          canEdit ? (
            <ButtonLink href="/abordagem/nova" icon={AddIcon}>
              Nova abordagem
            </ButtonLink>
          ) : null
        }
      />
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
