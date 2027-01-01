import type { NotificationType } from "@/app/generated/prisma/enums";
import type { Tone } from "@/components/ui/styles";
import { formatDateOnly, formatDayMonthWeekday } from "./format";
import { formatCents } from "./money";
import { canAccess, type BandModule, type ModuleAccess } from "./permissions";

/**
 * Central de notificações — catálogo e textos (funções puras, com teste).
 * Quem recebe (`receivesNotification`): `members` = quem vê o módulo do aviso; `admins` = quem edita o
 * módulo (administradores e perfis com "Editar") — ver NOTIFICATION_MODULE e lib/permissions.ts.
 * Quem causou a ação nunca recebe a própria notificação (o disparo passa `excludeUserId`).
 * Detalhes de cada tipo (gatilho, momento, deduplicação): docs/notificacoes.md.
 */

export type NotificationAudience = "members" | "admins";

export const NOTIFICATION_AUDIENCE: Record<NotificationType, NotificationAudience> = {
  LEAD_RECEIVED: "admins",
  REHEARSAL_CREATED: "members",
  REHEARSAL_CHANGED: "members",
  REHEARSAL_DECLINED: "admins",
  REHEARSAL_REMINDER: "members",
  SHOW_CREATED: "members",
  SHOW_CHANGED: "members",
  SHOW_CANCELLED: "members",
  SHOW_REMINDER: "members",
  PAYMENT_OVERDUE: "admins",
  MEMBER_JOINED: "admins",
  TESTIMONIAL_RECEIVED: "admins",
};

/** Módulo de cada aviso (perfis de acesso). `null` = só administradores da banda (gestão de integrantes). */
export const NOTIFICATION_MODULE: Record<NotificationType, BandModule | null> = {
  LEAD_RECEIVED: "marketing",
  REHEARSAL_CREATED: "administrativo",
  REHEARSAL_CHANGED: "administrativo",
  REHEARSAL_DECLINED: "administrativo",
  REHEARSAL_REMINDER: "administrativo",
  SHOW_CREATED: "administrativo",
  SHOW_CHANGED: "administrativo",
  SHOW_CANCELLED: "administrativo",
  SHOW_REMINDER: "administrativo",
  PAYMENT_OVERDUE: "financeiro",
  MEMBER_JOINED: null,
  TESTIMONIAL_RECEIVED: "marketing",
};

/**
 * Recebe o aviso? `members` = quem VÊ o módulo; `admins` = quem EDITA o módulo (administradores e
 * perfis com "Editar"). Sem módulo (entrou na banda) = só administradores.
 */
export function receivesNotification(
  type: NotificationType,
  member: { isAdmin: boolean; access: ModuleAccess },
): boolean {
  const bandModule = NOTIFICATION_MODULE[type];
  if (!bandModule) return member.isAdmin;
  return canAccess(member.access, bandModule, NOTIFICATION_AUDIENCE[type] === "admins" ? "edit" : "view");
}

/** Assunto (selo e ícone na central). */
export type NotificationTopic = "lead" | "rehearsal" | "show" | "finance" | "band" | "epk";

export const NOTIFICATION_TOPIC: Record<NotificationType, NotificationTopic> = {
  LEAD_RECEIVED: "lead",
  REHEARSAL_CREATED: "rehearsal",
  REHEARSAL_CHANGED: "rehearsal",
  REHEARSAL_DECLINED: "rehearsal",
  REHEARSAL_REMINDER: "rehearsal",
  SHOW_CREATED: "show",
  SHOW_CHANGED: "show",
  SHOW_CANCELLED: "show",
  SHOW_REMINDER: "show",
  PAYMENT_OVERDUE: "finance",
  MEMBER_JOINED: "band",
  TESTIMONIAL_RECEIVED: "epk",
};

export const NOTIFICATION_TOPIC_LABELS: Record<NotificationTopic, string> = {
  lead: "Contato",
  rehearsal: "Ensaio",
  show: "Show",
  finance: "Financeiro",
  band: "Banda",
  epk: "EPK",
};

/** Tom do selo: alerta (cancelado, atrasado, não vai) se destaca dos avisos comuns. */
export function notificationTone(type: NotificationType): Tone {
  if (type === "SHOW_CANCELLED" || type === "PAYMENT_OVERDUE") return "danger";
  if (type === "REHEARSAL_DECLINED") return "warning";
  return "neutral";
}

export type NotificationContent = {
  type: NotificationType;
  title: string;
  body: string | null;
  /** Caminho interno (sempre começa com "/"). */
  href: string;
};

/** "ter, 15/12 às 19:30" */
export function whenLabel(date: Date, time: string): string {
  return `${formatDayMonthWeekday(date)} às ${time}`;
}

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

export function leadReceived(lead: {
  id: string;
  name: string;
  eventType?: string | null;
  city?: string | null;
}): NotificationContent {
  return {
    type: "LEAD_RECEIVED",
    title: `Novo contato: ${lead.name}`,
    body: join(lead.eventType, lead.city) || "Pedido de orçamento recebido pelo site.",
    href: `/contatos/${lead.id}`,
  };
}

type RehearsalInfo = { id: string; name: string; date: Date; time: string; location?: string | null };

export function rehearsalCreated(r: RehearsalInfo): NotificationContent {
  return {
    type: "REHEARSAL_CREATED",
    title: `Novo ensaio: ${r.name}`,
    body: `${join(whenLabel(r.date, r.time), r.location)}. Você vai?`,
    href: `/ensaios/${r.id}`,
  };
}

export function rehearsalChanged(r: RehearsalInfo): NotificationContent {
  return {
    type: "REHEARSAL_CHANGED",
    title: `Ensaio alterado: ${r.name}`,
    body: `Agora: ${join(whenLabel(r.date, r.time), r.location)}. Confira se você ainda vai.`,
    href: `/ensaios/${r.id}`,
  };
}

export function rehearsalDeclined(r: RehearsalInfo & { memberName: string }): NotificationContent {
  return {
    type: "REHEARSAL_DECLINED",
    title: `${r.memberName} não vai ao ensaio`,
    body: join(r.name, whenLabel(r.date, r.time)),
    href: `/ensaios/${r.id}?data=${ymd(r.date)}`,
  };
}

export function rehearsalReminder(r: RehearsalInfo & { answered: boolean }): NotificationContent {
  return {
    type: "REHEARSAL_REMINDER",
    title: `Amanhã tem ensaio: ${r.name}`,
    body: `${join(`Às ${r.time}`, r.location)}.${r.answered ? "" : " Você ainda não respondeu se vai."}`,
    href: `/ensaios/${r.id}?data=${ymd(r.date)}`,
  };
}

type ShowInfo = { id: string; label: string; date: Date; time: string; city?: string | null };

export function showCreated(s: ShowInfo): NotificationContent {
  return {
    type: "SHOW_CREATED",
    title: `Show marcado: ${s.label}`,
    body: join(whenLabel(s.date, s.time), s.city),
    href: `/shows/${s.id}`,
  };
}

export function showChanged(s: ShowInfo): NotificationContent {
  return {
    type: "SHOW_CHANGED",
    title: `Show alterado: ${s.label}`,
    body: `Agora: ${join(whenLabel(s.date, s.time), s.city)}.`,
    href: `/shows/${s.id}`,
  };
}

export function showCancelled(s: ShowInfo): NotificationContent {
  return {
    type: "SHOW_CANCELLED",
    title: `Show cancelado: ${s.label}`,
    body: join(whenLabel(s.date, s.time), s.city),
    href: `/shows/${s.id}`,
  };
}

export function showReminder(s: ShowInfo): NotificationContent {
  return {
    type: "SHOW_REMINDER",
    title: `Amanhã tem show: ${s.label}`,
    body: `${join(`Às ${s.time}`, s.city)}.`,
    href: `/shows/${s.id}`,
  };
}

export function paymentOverdue(s: { id: string; label: string; cents: number; dueDate: Date }): NotificationContent {
  return {
    type: "PAYMENT_OVERDUE",
    title: `Cachê atrasado: ${s.label}`,
    body: `${formatCents(s.cents)} venceu em ${formatDateOnly(s.dueDate)}. Marque como pago quando receber.`,
    href: `/shows/${s.id}`,
  };
}

export function memberJoined(m: { name: string; roleLabel: string }): NotificationContent {
  return {
    type: "MEMBER_JOINED",
    title: `${m.name} entrou na banda`,
    body: `Acesso: ${m.roleLabel}.`,
    href: "/banda/usuarios",
  };
}

export function testimonialReceived(author: string): NotificationContent {
  return {
    type: "TESTIMONIAL_RECEIVED",
    title: `Novo depoimento: ${author}`,
    body: "Leia e escolha se ele aparece no EPK da banda.",
    href: "/epk#depoimentos",
  };
}

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** O que mudou num show para avisar os integrantes (cancelar tem prioridade sobre alterar). */
export function showChangeKind(
  before: { date: Date; time: string; venueId: string | null; privateCity: string | null; cancelledAt: Date | null },
  after: { date: Date; time: string; venueId: string | null; privateCity: string | null; cancelledAt: Date | null },
): "cancelled" | "changed" | null {
  if (after.cancelledAt) return before.cancelledAt ? null : "cancelled";
  // Reativado (descancelado) também é mudança que a banda precisa saber.
  if (before.cancelledAt) return "changed";
  const moved =
    before.date.getTime() !== after.date.getTime() ||
    before.time !== after.time ||
    before.venueId !== after.venueId ||
    (after.venueId === null && before.privateCity !== after.privateCity);
  return moved ? "changed" : null;
}

/** Mudou dia, horário, local ou recorrência do ensaio (as respostas de presença podem não valer mais). */
export function rehearsalScheduleChanged(
  before: { date: Date; time: string; location: string; recurrence: string },
  after: { date: Date; time: string; location: string; recurrence: string },
): boolean {
  return (
    before.date.getTime() !== after.date.getTime() ||
    before.time !== after.time ||
    before.location !== after.location ||
    before.recurrence !== after.recurrence
  );
}

/** Caminho interno seguro (evita open redirect ao abrir uma notificação). */
export function safeInternalHref(href: string): string {
  return href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") ? href : "/notificacoes";
}

/** Corpo do Web Push (lido por public/sw.js). `url` passa por /notificacoes/<id>/abrir (marca como lida). */
export function pushPayload(notification: { id: string; title: string; body: string | null }, bandName?: string) {
  return {
    title: notification.title,
    body: join(bandName, notification.body) || undefined,
    url: `/notificacoes/${notification.id}/abrir`,
    tag: notification.id,
  };
}
