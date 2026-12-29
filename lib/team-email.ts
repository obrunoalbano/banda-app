import type { PlanCycle } from "@/app/generated/prisma/enums";
import { PRODUCT_NAME } from "@/components/ui/Brand";
import { PAYMENT_GRACE_DAYS } from "@/lib/billing";
import { escapeHtml } from "@/lib/email";
import { addDays } from "@/lib/finance";
import { formatDateOnly } from "@/lib/format";
import { formatCents } from "@/lib/money";
import { PLAN_CYCLE_LABELS, PLAN_PRICE } from "@/lib/plans";

/**
 * Emails para a equipe do produto (contas do painel). Textos puros, com teste; o envio fica em
 * lib/notify-team.ts. Só nome da banda e plano: contato e detalhes ficam no painel. Ver docs/admin.md §4.2.
 */

export type TeamEvent =
  | { type: "pedido"; cycle: PlanCycle }
  | { type: "atraso"; cycle: PlanCycle | null; accessUntil: Date | null };

function eventText(event: TeamEvent, band: string): { subject: string; lines: string[] } {
  if (event.type === "pedido") {
    const cents = event.cycle === "ANUAL" ? PLAN_PRICE.yearlyCents : PLAN_PRICE.monthlyCents;
    return {
      subject: `${band} pediu o Pro`,
      lines: [
        `A banda ${band} pediu para assinar o Pro.`,
        `Plano ${PLAN_CYCLE_LABELS[event.cycle].toLowerCase()}, ${formatCents(cents)}.`,
        "Combine o pagamento e libere o Pro no painel.",
      ],
    };
  }
  const plan = event.cycle ? `Plano ${PLAN_CYCLE_LABELS[event.cycle].toLowerCase()}` : "Plano Pro";
  return {
    subject: `Pagamento atrasado: ${band}`,
    lines: [
      `O pagamento do Pro da banda ${band} não passou.`,
      event.accessUntil
        ? `${plan}, venceu em ${formatDateOnly(addDays(event.accessUntil, -PAYMENT_GRACE_DAYS))}. Sem pagamento, o Pro acaba em ${formatDateOnly(event.accessUntil)}.`
        : `${plan}.`,
    ],
  };
}

export function teamEmail(event: TeamEvent, bandName: string, url: string) {
  // O nome vem da banda: em uma linha só e curto, para caber no assunto.
  const band = bandName.replace(/\s+/g, " ").trim().slice(0, 80);
  const { subject, lines } = eventText(event, band);
  const footer = `Você recebe este email porque tem uma conta no painel do ${PRODUCT_NAME}.`;
  return {
    subject,
    text: [...lines, "", "Abrir a banda no painel:", url, "", footer].join("\n"),
    html: [
      ...lines.map((l) => `<p>${escapeHtml(l)}</p>`),
      `<p><a href="${escapeHtml(url)}">Abrir a banda no painel</a></p>`,
      `<p>${footer}</p>`,
    ].join("\n"),
  };
}
