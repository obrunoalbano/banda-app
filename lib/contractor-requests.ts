/**
 * Pedidos de contato e agenda do contratante (docs/contratantes.md): tipos de evento, agrupamento por
 * data e textos. Puro, seguro para client, com teste.
 */
import { formatDateOnlyWeekday } from "@/lib/format";
import { toDateOnlyString } from "@/lib/shows";

export const CONTRACTOR_LIMITS = {
  message: 2000,
  /** Casas por conta: bem acima do uso real, só evita abuso. */
  venues: 50,
} as const;

/** Todos os tipos aceitos. O formulário mostra a lista de quem escolheu uma casa ou a de quem não escolheu. */
export const EVENT_TYPES = [
  "Show na casa",
  "Aniversário",
  "Casamento",
  "Festa particular",
  "Evento de empresa",
  "Outro",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const VENUE_EVENT_TYPES: EventType[] = ["Show na casa", "Festa particular", "Evento de empresa", "Outro"];
export const EVENT_TYPES_WITHOUT_VENUE: EventType[] = EVENT_TYPES.filter((t) => t !== "Show na casa");

/** Origem do contato na banda. Quem decide que o contato veio da busca é `Lead.fromContractor`. */
export const CONTRACTOR_LEAD_SOURCE = "Busca de contratantes";

export type RequestInput = {
  id: string;
  bandName: string;
  /** Página da banda na busca; `null` = ela não aparece mais (sem link). */
  bandSlug: string | null;
  eventDate: Date;
  eventType: string;
  state: string;
  city: string;
  venueId: string | null;
  venueName: string | null;
  message: string;
  createdAt: Date;
  hiredAt: Date | null;
  hiredDate: Date | null;
  startTime: string | null;
  endTime: string | null;
  place: string | null;
  valueCents: number | null;
};

/** "Casa do Porto, Curitiba/PR" ou "Curitiba/PR". */
export function requestPlace(r: Pick<RequestInput, "venueName" | "city" | "state">): string {
  return [r.venueName, `${r.city}/${r.state}`].filter(Boolean).join(", ");
}

export type RequestItem = {
  id: string;
  bandName: string;
  bandSlug: string | null;
  sentLabel: string;
  hired: boolean;
  /** Dia do show na agenda (contratado). */
  hiredDate: string | null;
  /** Só quando a mensagem é diferente da dos outros pedidos da mesma data. */
  message: string | null;
};

export type RequestGroup = {
  key: string;
  dateLabel: string;
  eventLabel: string;
  /** Mensagem comum a todos os pedidos do grupo. */
  message: string | null;
  /** Nome de quem foi contratado para a data. */
  closedWith: string | null;
  past: boolean;
  openCount: number;
  /** Como o formulário "O que ficou combinado" começa. */
  defaults: { date: string; place: string };
  items: RequestItem[];
};

/**
 * Pedidos para a mesma data, o mesmo evento e o mesmo lugar ficam juntos. Datas que vêm primeiro,
 * depois as que já passaram (da mais recente para a mais antiga). Contratado primeiro no grupo.
 */
export function groupRequests(
  requests: RequestInput[],
  { today, sentLabel }: { today: Date; sentLabel: (date: Date) => string },
): RequestGroup[] {
  const groups = new Map<string, RequestInput[]>();
  for (const r of requests) {
    const key = [toDateOnlyString(r.eventDate), r.eventType, r.venueId ?? r.venueName ?? "", r.state, r.city].join("|");
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.entries()]
    .sort(([, [a]], [, [b]]) => {
      const pastA = a.eventDate < today;
      const pastB = b.eventDate < today;
      if (pastA !== pastB) return pastA ? 1 : -1;
      return (a.eventDate.getTime() - b.eventDate.getTime()) * (pastA ? -1 : 1);
    })
    .map(([key, list]) => {
      const [first] = list;
      const sorted = [...list].sort(
        (a, b) => Number(!!b.hiredAt) - Number(!!a.hiredAt) || b.createdAt.getTime() - a.createdAt.getTime(),
      );
      const sameMessage = list.every((r) => r.message === first.message);
      return {
        key,
        dateLabel: capitalize(formatDateOnlyWeekday(first.eventDate)),
        eventLabel: `${first.eventType}, ${requestPlace(first)}`,
        message: sameMessage ? first.message : null,
        closedWith: sorted[0].hiredAt ? sorted[0].bandName : null,
        past: first.eventDate < today,
        openCount: list.filter((r) => !r.hiredAt).length,
        defaults: { date: toDateOnlyString(first.eventDate), place: requestPlace(first) },
        items: sorted.map((r) => ({
          id: r.id,
          bandName: r.bandName,
          bandSlug: r.bandSlug,
          sentLabel: sentLabel(r.createdAt),
          hired: !!r.hiredAt,
          hiredDate: r.hiredDate ? toDateOnlyString(r.hiredDate) : null,
          message: sameMessage ? null : r.message,
        })),
      };
    });
}

export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
}

/** "1 pedido em aberto", "3 pedidos em aberto", "Nenhum pedido em aberto". */
export function openRequestsLabel(count: number): string {
  if (count === 0) return "Nenhum pedido em aberto";
  return count === 1 ? "1 pedido em aberto" : `${count} pedidos em aberto`;
}

/** "21:00" → "21h"; "22:30" → "22h30". */
export function hourLabel(time: string): string {
  const [h, m] = time.split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}

/** "21h às 22h30"; sem fim: "21h". */
export function hoursLabel(start: string, end: string | null): string {
  return end ? `${hourLabel(start)} às ${hourLabel(end)}` : hourLabel(start);
}

/** Dias do mês em semanas que começam no domingo: `null` = espaço antes do dia 1. */
export function monthDays(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
}

/** "2027-01" + 1 → "2027-02"; + -1 → "2026-12". */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}
