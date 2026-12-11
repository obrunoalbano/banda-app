"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { InstallAppButton } from "@/components/InstallAppButton";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { NotificationIcon, NotificationOffIcon } from "@/components/ui/icons";

type State = "checking" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/** Chave VAPID pública (base64url) → bytes para o PushManager. */
function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

const DESCRIPTIONS: Record<State, string> = {
  checking: "Verificando este aparelho…",
  unsupported: "Este navegador não recebe notificações. As novidades continuam aqui na central.",
  "ios-install":
    "No iPhone e no iPad, as notificações só funcionam no app instalado: adicione à Tela de Início e ative por lá.",
  denied:
    "As notificações estão bloqueadas para este site no navegador. Libere nas configurações do site e volte aqui.",
  off: "Receba no celular ou no computador os avisos de shows, ensaios e contatos novos, mesmo com o app fechado.",
  on: "Este aparelho recebe as notificações da sua conta. Ao sair da conta, elas param de chegar aqui.",
};

/**
 * "Notificações neste aparelho" (Web Push). Liga/desliga a inscrição do navegador atual.
 * `registeredHere`: o servidor já conhece a inscrição deste navegador para esta conta (cookie).
 */
export function PushToggle({ publicKey, registeredHere }: { publicKey: string; registeredHere: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function check(): Promise<State> {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) return isIos() && !isStandalone() ? "ios-install" : "unsupported";
      if (Notification.permission === "denied") return "denied";
      const subscription = await currentSubscription().catch(() => null);
      return subscription && registeredHere && Notification.permission === "granted" ? "on" : "off";
    }
    check().then((s) => {
      if (!cancelled) setState(s);
    });
    return () => {
      cancelled = true;
    };
  }, [registeredHere]);

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));
      const res = await fetch("/api/push/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error);
      setState("on");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Não foi possível ativar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError(null);
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        await fetch("/api/push/subscription", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe().catch(() => undefined);
      }
      setState("off");
      router.refresh();
    } catch {
      setError("Não foi possível desativar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const action =
    state === "on" ? (
      <Button variant="secondary" icon={NotificationOffIcon} loading={busy} onClick={disable}>
        Desativar neste aparelho
      </Button>
    ) : state === "off" ? (
      <Button icon={NotificationIcon} loading={busy} onClick={enable}>
        Ativar neste aparelho
      </Button>
    ) : state === "ios-install" ? (
      <InstallAppButton />
    ) : null;

  return (
    <Card title="Notificações neste aparelho" description={DESCRIPTIONS[state]} actions={action} className="mb-6">
      {error ? <Alert>{error}</Alert> : null}
    </Card>
  );
}
