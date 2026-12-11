import webpush from "web-push";
import { prisma } from "./prisma";

/**
 * Web Push (VAPID). Sem as chaves no ambiente o push fica desligado: a central continua
 * funcionando e a tela não oferece "Ativar no aparelho". Chaves: `npx web-push generate-vapid-keys`.
 * - NEXT_PUBLIC_VAPID_PUBLIC_KEY: pública (vai para o navegador ao inscrever).
 * - VAPID_PRIVATE_KEY: segredo do servidor.
 * - VAPID_SUBJECT: contato do remetente para os serviços de push (mailto: ou https://).
 */
export function pushPublicKey(): string | null {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
}

let configured: boolean | null = null;

function configure(): boolean {
  if (configured !== null) return configured;
  const publicKey = pushPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || process.env.NEXT_PUBLIC_APP_URL;
  if (!publicKey || !privateKey || !subject) {
    configured = false;
    return false;
  }
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    configured = true;
  } catch (error) {
    console.error("[push] chaves VAPID inválidas — push desligado.", error);
    configured = false;
  }
  return configured;
}

export type PushMessage = { title: string; body?: string; url: string; tag?: string };

/** Inscrição expirada ou removida pelo navegador: apagar e não tentar de novo. */
function isGone(error: unknown): boolean {
  const status = (error as { statusCode?: number })?.statusCode;
  return status === 404 || status === 410;
}

/**
 * Envia uma mensagem para todos os aparelhos de cada usuário. Nunca lança: push é um "extra"
 * (a notificação já está gravada na central). Devolve quantos aparelhos receberam.
 */
export async function sendPush(messages: { userId: string; message: PushMessage }[]): Promise<number> {
  if (!messages.length || !configure()) return 0;
  const userIds = [...new Set(messages.map((m) => m.userId))];
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: { in: userIds } },
    select: { id: true, userId: true, endpoint: true, p256dh: true, auth: true },
  });
  if (!subscriptions.length) return 0;

  const delivered: string[] = [];
  const gone: string[] = [];
  await Promise.all(
    messages.flatMap(({ userId, message }) =>
      subscriptions
        .filter((s) => s.userId === userId)
        .map(async (s) => {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              JSON.stringify(message),
              // Vale por 1 dia: aparelho desligado recebe quando voltar (lembrete de amanhã ainda serve).
              { TTL: 60 * 60 * 24, urgency: "normal", ...(message.tag && { topic: topicFor(message.tag) }) },
            );
            delivered.push(s.id);
          } catch (error) {
            if (isGone(error)) gone.push(s.id);
            else console.error("[push] falha ao enviar", (error as { statusCode?: number })?.statusCode ?? error);
          }
        }),
    ),
  );
  await Promise.all([
    gone.length ? prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } }) : null,
    delivered.length
      ? prisma.pushSubscription.updateMany({ where: { id: { in: delivered } }, data: { lastSuccessAt: new Date() } })
      : null,
  ]);
  return delivered.length;
}

/** `Topic` do Web Push: até 32 caracteres do alfabeto base64url (substitui mensagem pendente igual). */
function topicFor(tag: string): string {
  return tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
}
