"use client";

import { Card } from "@/components/ui/Card";
import { TextAreaField } from "@/components/ui/fields";
import { EPK_LIMITS } from "@/lib/epk";
import { formatInteger } from "@/lib/format";
import { useEpkSection } from "./epk-hooks";
import { SaveRow } from "./EpkParts";

export function EpkReleaseSection({ release }: { release: string | null }) {
  const section = useEpkSection(release ?? "");
  return (
    <Card title="Release" description="Quem é a banda e como é o show.">
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void section.save({ release: section.draft }, "Release salvo.");
        }}
      >
        <TextAreaField
          label="Texto"
          rows={10}
          maxLength={EPK_LIMITS.release}
          value={section.draft}
          onChange={(e) => section.setDraft(e.target.value)}
          hint={`O primeiro parágrafo aparece maior: comece pelo mais importante. ${formatInteger(section.draft.length)}/${formatInteger(EPK_LIMITS.release)}`}
        />
        <SaveRow {...section} label="Salvar release" />
      </form>
    </Card>
  );
}
