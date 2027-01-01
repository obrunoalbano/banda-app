"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useState } from "react";

/** Convite para cadastrar casas. "Agora não" vale para sempre; o caminho continua no menu da conta. */
export function VenuesNotice() {
  const { submit } = useJsonSubmit();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return (
      <p role="status" className="mt-4 text-sm text-fg-muted">
        Quando quiser, cadastre suas casas em Minhas casas, no menu da sua conta.
      </p>
    );
  }
  return (
    <section
      aria-label="Casas de show"
      className="mt-4 flex flex-col gap-3 rounded-lg border border-line bg-surface-muted p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="text-sm">
        <p className="font-medium text-fg">Você cuida de uma ou mais casas de show?</p>
        <p className="mt-0.5 text-fg-muted">
          Cadastre cada casa e a busca, os pedidos e a agenda ficam separados por ela.
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <ButtonLink href="/contratante/casas/nova" variant="secondary">
          Cadastrar casa
        </ButtonLink>
        <Button
          variant="ghost"
          onClick={() => {
            // Some na hora; se não gravar, o aviso só volta na próxima visita.
            setDismissed(true);
            void submit("/api/contractor/account", "PATCH", { hideVenuesNotice: true });
          }}
        >
          Agora não
        </Button>
      </div>
    </section>
  );
}
