"use client";

import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ExternalLinkIcon, PublishIcon, ShowPasswordIcon } from "@/components/ui/icons";
import { showToast } from "@/components/ui/Toast";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { EPK_SECTION_LABELS, type EpkSection } from "@/lib/epk";

/** Situação do EPK: publicar/despublicar, link para divulgar, prévia e o que ainda está vazio. */
export function EpkPublishPanel({
  url,
  enabled,
  block,
  missing,
  canEdit,
}: {
  url: string;
  enabled: boolean;
  /** Motivo para ainda não poder publicar (ou `null`). */
  block: string | null;
  missing: EpkSection[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();

  async function publish(next: boolean): Promise<string | null> {
    const data = await submit("/api/epk", "PATCH", { enabled: next });
    if (!data) return "Não foi possível salvar. Tente de novo.";
    showToast(next ? "EPK publicado." : "EPK despublicado.");
    router.refresh();
    return null;
  }

  return (
    <Card
      title="Página do EPK"
      description="Um link com tudo o que o contratante precisa ver da banda."
      actions={enabled ? <Badge tone="success">Publicado</Badge> : <Badge>Não publicado</Badge>}
    >
      <div className="flex flex-col gap-4">
        {error ? <Alert>{error}</Alert> : null}
        {enabled ? (
          <CodeBlock label="Link para enviar" copyable>
            {url}
          </CodeBlock>
        ) : null}
        {canEdit && !enabled && block ? <p className="text-sm text-fg-muted">{block}</p> : null}
        {canEdit && !block && missing.length > 0 ? (
          <p className="text-sm text-fg-muted">
            Ainda falta completar: {missing.map((s) => EPK_SECTION_LABELS[s].toLowerCase()).join(", ")}. O que estiver
            vazio não aparece na página.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          {canEdit && !enabled ? (
            <Button icon={PublishIcon} loading={loading} disabled={!!block} onClick={() => void publish(true)}>
              Publicar EPK
            </Button>
          ) : null}
          {enabled ? (
            <ButtonLink href={url} icon={ExternalLinkIcon} variant="secondary" target="_blank" rel="noopener noreferrer">
              Abrir página
            </ButtonLink>
          ) : (
            <ButtonLink href="/epk/previa" icon={ShowPasswordIcon} variant="secondary">
              Ver prévia
            </ButtonLink>
          )}
          {canEdit && enabled ? (
            <ConfirmButton
              label="Despublicar"
              variant="ghost"
              title="Despublicar o EPK?"
              description="Quem abrir o link verá que a página não existe. Nada é apagado, e você pode publicar de novo quando quiser."
              confirmLabel="Despublicar"
              tone="danger"
              onConfirm={() => publish(false)}
            />
          ) : null}
        </div>
      </div>
    </Card>
  );
}
