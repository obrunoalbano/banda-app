/**
 * Formatadores compartilhados. Instâncias de `Intl` são criadas uma vez no módulo
 * (criar por linha de tabela é caro).
 *
 * Fusos:
 * - `Show.date` é data pura gravada em UTC 00:00 → formatar SEMPRE em UTC (senão vira o dia anterior).
 * - Timestamps reais (`createdAt`, etc.) → formatar no fuso da banda (America/Sao_Paulo).
 */

export const APP_TIME_ZONE = "America/Sao_Paulo";

const dateOnlyFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });
const dateTimeShortFmt = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: APP_TIME_ZONE,
});
const dateTimeFullFmt = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: APP_TIME_ZONE,
});
const ymdInAppZone = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIME_ZONE });
const monthNameFmt = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const relativeFmt = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
const monthShortFmt = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const monthYearFmt = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: APP_TIME_ZONE });
const weekdayShortFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const weekdayLongFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });
const dayMonthFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const dateLongFmt = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Data pura (UTC 00:00) → "15/12/2026". */
export function formatDateOnly(date: Date): string {
  return dateOnlyFmt.format(date);
}

/** Data pura com dia da semana: "ter, 15/12/2026" (listas em que a data é o destaque). */
export function formatDateOnlyWeekday(date: Date): string {
  return `${stripDot(weekdayShortFmt.format(date))}, ${dateOnlyFmt.format(date)}`;
}

/** Data pura curta, sem ano: "ter, 15/12" (indicadores com pouco espaço). */
export function formatDayMonthWeekday(date: Date): string {
  return `${stripDot(weekdayShortFmt.format(date))}, ${dayMonthFmt.format(date)}`;
}

/** Data pura em frase: "quarta, 30/12". */
export function formatWeekdayDayMonth(date: Date): string {
  return `${weekdayLongFmt.format(date).replace("-feira", "")}, ${dayMonthFmt.format(date)}`;
}

/** Data pura por extenso: "terça-feira, 15 de dezembro de 2026". */
export function formatDateOnlyLong(date: Date): string {
  return dateLongFmt.format(date);
}

/** Timestamp → "15/12/2026 14:30" no fuso da app. */
export function formatDateTimeShort(date: Date): string {
  return dateTimeShortFmt.format(date);
}

/** Timestamp → "terça-feira, 15 de dezembro de 2026 14:30" no fuso da app. */
export function formatDateTimeFull(date: Date): string {
  return dateTimeFullFmt.format(date);
}

/** Quando foi enviado: "hoje, às 10h42", "ontem, às 19h05" ou "em 15/12/2026" (fuso da app). */
export function formatSentAt(date: Date, now: Date = new Date()): string {
  const [day, time = ""] = dateTimeShortFmt.format(date).split(/,?\s+/);
  const at = time.replace(":", "h");
  if (ymdInAppZone.format(date) === ymdInAppZone.format(now)) return `hoje, às ${at}`;
  if (ymdInAppZone.format(date) === ymdInAppZone.format(new Date(now.getTime() - 86_400_000))) return `ontem, às ${at}`;
  return `em ${day}`;
}

/** 1..12 → "Dezembro". */
export function monthLabel(month1to12: number): string {
  const name = monthNameFmt.format(new Date(Date.UTC(2000, month1to12 - 1, 1)));
  return name.charAt(0).toLocaleUpperCase("pt-BR") + name.slice(1);
}

/** Só dígitos. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Máscara de telefone BR enquanto digita: (11) 99999-0000 / (11) 3333-0000.
 * Números com DDI (+55...) ou fora do padrão são devolvidos sem máscara.
 */
export function maskPhoneBr(value: string): string {
  if (value.trim().startsWith("+")) return value;
  const d = digitsOnly(value).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Link wa.me a partir de um telefone livre. Assume Brasil (55) quando vier só DDD+número. */
export function whatsappHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = digitsOnly(phone);
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (d.length < 12) return null;
  return `https://wa.me/${d}`;
}

/** "@casa", "casa" ou URL → URL do perfil. */
export function instagramHref(value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "").replace(/^(www\.)?instagram\.com\//i, "").replace(/\/+$/, "");
  if (!/^[A-Za-z0-9._]{1,30}$/.test(handle)) return null;
  return `https://instagram.com/${handle}`;
}

/** Remove o ponto final de abreviações do Intl ("dez." → "dez"). */
const stripDot = (s: string) => s.replace(/\.$/, "");

/**
 * Data pura "YYYY-MM-DD" em partes para o bloco de data da agenda:
 * { day: "15", month: "dez", weekday: "ter", long: "terça-feira, 15 de dezembro de 2026" }.
 */
export function dateParts(ymd: string): { day: string; month: string; weekday: string; long: string } {
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return {
    day: String(d),
    month: stripDot(monthShortFmt.format(date)),
    weekday: stripDot(weekdayShortFmt.format(date)),
    long: dateLongFmt.format(date),
  };
}

/** Tempo relativo em pt-BR: "agora há pouco", "há 5 minutos", "ontem", "há 3 dias", "há 2 meses". */
export function formatRelative(date: Date, now: Date = new Date()): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "agora há pouco";
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["minute", 60],
    ["hour", 3600],
    ["day", 86400],
    ["month", 2592000],
    ["year", 31536000],
  ];
  let unit: Intl.RelativeTimeFormatUnit = "minute";
  let size = 60;
  for (const [u, s] of units) {
    if (abs >= s) {
      unit = u;
      size = s;
    }
  }
  return relativeFmt.format(Math.round(seconds / size), unit);
}

/** Timestamp → "out/2026" (selos de verificação/atividade). */
export function formatMonthYear(date: Date): string {
  const parts = monthYearFmt.formatToParts(date);
  const month = (parts.find((p) => p.type === "month")?.value ?? "").replace(/\.$/, "");
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  return `${month}/${year}`;
}

const integerFmt = new Intl.NumberFormat("pt-BR");

/** 5775 → "5.775". */
export function formatInteger(n: number): string {
  return integerFmt.format(n);
}

/**
 * Iniciais para o avatar: primeira letra do primeiro e do último nome ("Ana Maria Souza" → "AS").
 * Sem nome, usa a primeira letra do email; sem nada, "?".
 */
export function initials(name: string | null | undefined, email?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const letters =
    parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts.length === 1 ? [parts[0]] : [email?.trim() ?? ""];
  const result = letters.map((p) => Array.from(p)[0] ?? "").join("");
  return result ? result.toLocaleUpperCase("pt-BR") : "?";
}
