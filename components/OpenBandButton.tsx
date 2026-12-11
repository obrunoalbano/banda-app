"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useJsonSubmit } from "@/hooks/useJsonSubmit";
import { useRouter } from "next/navigation";

/** Abre uma banda da qual o usuário já é integrante (troca a banda ativa e vai para o Início). */
export function OpenBandButton({ bandId, bandName }: { bandId: string; bandName: string }) {
  const router = useRouter();
  const { submit, loading, error } = useJsonSubmit();

  async function open() {
    const data = await submit("/api/bands/current", "POST", { bandId }, "Não foi possível abrir a banda.");
    if (!data) return;
    router.push("/inicio");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <Alert>{error}</Alert> : null}
      <Button className="w-full" loading={loading} onClick={() => void open()}>
        Abrir a {bandName}
      </Button>
    </div>
  );
}
