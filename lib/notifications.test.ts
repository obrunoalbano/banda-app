import { describe, expect, it } from "vitest";
import {
  NOTIFICATION_AUDIENCE,
  leadReceived,
  memberJoined,
  testimonialReceived,
  paymentOverdue,
  pushPayload,
  receivesNotification,
  rehearsalCreated,
  rehearsalDeclined,
  rehearsalReminder,
  rehearsalScheduleChanged,
  safeInternalHref,
  showCancelled,
  showChangeKind,
  showCreated,
  whenLabel,
} from "./notifications";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe("textos", () => {
  it("data curta com dia da semana e hora", () => {
    expect(whenLabel(d("2026-12-15"), "19:30")).toBe("ter, 15/12 às 19:30");
  });

  it("contato novo: tipo de evento e cidade, ou texto padrão", () => {
    expect(leadReceived({ id: "l1", name: "Maria", eventType: "Casamento", city: "Campinas" })).toEqual({
      type: "LEAD_RECEIVED",
      title: "Novo contato: Maria",
      body: "Casamento · Campinas",
      href: "/contatos/l1",
    });
    expect(leadReceived({ id: "l1", name: "Maria" }).body).toBe("Pedido de orçamento recebido pelo site.");
  });

  it("ensaio novo pede confirmação; lembrete avisa quem não respondeu", () => {
    const r = { id: "r1", name: "Ensaio geral", date: d("2026-12-15"), time: "19:30", location: "Estúdio" };
    expect(rehearsalCreated(r).body).toBe("ter, 15/12 às 19:30 · Estúdio. Você vai?");
    expect(rehearsalReminder({ ...r, answered: false }).body).toBe(
      "Às 19:30 · Estúdio. Você ainda não respondeu se vai.",
    );
    expect(rehearsalReminder({ ...r, answered: true }).body).toBe("Às 19:30 · Estúdio.");
    expect(rehearsalReminder({ ...r, answered: true }).href).toBe("/ensaios/r1?data=2026-12-15");
    expect(rehearsalDeclined({ ...r, memberName: "João" }).title).toBe("João não vai ao ensaio");
  });

  it("show, cachê atrasado e integrante", () => {
    const s = { id: "s1", label: "Pub Rock", date: d("2026-12-12"), time: "22:00", city: "Campinas" };
    expect(showCreated(s).body).toBe("sáb, 12/12 às 22:00 · Campinas");
    expect(showCancelled(s).title).toBe("Show cancelado: Pub Rock");
    expect(
      paymentOverdue({ id: "s1", label: "Pub Rock", cents: 80000, dueDate: d("2026-12-01") }).body?.replace(
        /\u00a0/g,
        " ",
      ),
    ).toBe("R$ 800,00 venceu em 01/12/2026. Marque como pago quando receber.");
    expect(memberJoined({ name: "Ana", roleLabel: "Visualizador" }).href).toBe("/banda/usuarios");
  });
});

describe("quem recebe", () => {
  it("dinheiro, contatos e entradas na banda só para administradores", () => {
    expect(NOTIFICATION_AUDIENCE.PAYMENT_OVERDUE).toBe("admins");
    expect(NOTIFICATION_AUDIENCE.LEAD_RECEIVED).toBe("admins");
    expect(NOTIFICATION_AUDIENCE.MEMBER_JOINED).toBe("admins");
    expect(NOTIFICATION_AUDIENCE.SHOW_CANCELLED).toBe("members");
  });
});

describe("receivesNotification (perfis de acesso)", () => {
  const none = { administrativo: null, financeiro: null, marketing: null, configuracoes: null } as const;
  const musico = { isAdmin: false, access: { ...none, administrativo: "VIEW" as const } };
  const producao = { isAdmin: false, access: { ...none, marketing: "EDIT" as const, financeiro: "EDIT" as const } };
  const admin = {
    isAdmin: true,
    access: { administrativo: "EDIT", financeiro: "EDIT", marketing: "EDIT", configuracoes: "EDIT" } as const,
  };

  it("avisos de todos exigem ver o módulo", () => {
    expect(receivesNotification("SHOW_CREATED", musico)).toBe(true);
    expect(receivesNotification("SHOW_CREATED", producao)).toBe(false);
  });

  it("avisos de gestão exigem editar o módulo", () => {
    expect(receivesNotification("REHEARSAL_DECLINED", musico)).toBe(false);
    expect(receivesNotification("LEAD_RECEIVED", producao)).toBe(true);
    expect(receivesNotification("PAYMENT_OVERDUE", producao)).toBe(true);
    expect(receivesNotification("PAYMENT_OVERDUE", musico)).toBe(false);
  });

  it("entrada de integrante só para administradores", () => {
    expect(receivesNotification("MEMBER_JOINED", producao)).toBe(false);
    expect(receivesNotification("MEMBER_JOINED", admin)).toBe(true);
  });
});

describe("showChangeKind", () => {
  const base = { date: d("2026-12-12"), time: "22:00", venueId: "v1", privateCity: null, cancelledAt: null };
  it("cancelar tem prioridade; cancelado de novo não repete", () => {
    expect(showChangeKind(base, { ...base, time: "21:00", cancelledAt: d("2026-12-01") })).toBe("cancelled");
    expect(showChangeKind({ ...base, cancelledAt: d("2026-12-01") }, { ...base, cancelledAt: d("2026-12-01") })).toBe(
      null,
    );
  });
  it("data, horário, casa ou cidade do evento particular", () => {
    expect(showChangeKind(base, { ...base, date: d("2026-12-13") })).toBe("changed");
    expect(showChangeKind(base, { ...base, venueId: "v2" })).toBe("changed");
    const priv = { ...base, venueId: null, privateCity: "Santos" };
    expect(showChangeKind(priv, { ...priv, privateCity: "Campinas" })).toBe("changed");
    expect(showChangeKind({ ...base, cancelledAt: d("2026-12-01") }, base)).toBe("changed");
  });
  it("cachê, pagamento e outros campos não avisam", () => {
    expect(showChangeKind(base, { ...base })).toBe(null);
  });
});

describe("rehearsalScheduleChanged", () => {
  const base = { date: d("2026-12-15"), time: "19:30", location: "Estúdio", recurrence: "WEEKLY" };
  it("avisa só quando muda dia, hora, local ou recorrência", () => {
    expect(rehearsalScheduleChanged(base, { ...base })).toBe(false);
    expect(rehearsalScheduleChanged(base, { ...base, time: "20:00" })).toBe(true);
    expect(rehearsalScheduleChanged(base, { ...base, recurrence: "NONE" })).toBe(true);
  });
});

describe("segurança e push", () => {
  it("só caminhos internos", () => {
    expect(safeInternalHref("/shows/1")).toBe("/shows/1");
    expect(safeInternalHref("//evil.com")).toBe("/notificacoes");
    expect(safeInternalHref("https://evil.com")).toBe("/notificacoes");
    expect(safeInternalHref("/\\evil.com")).toBe("/notificacoes");
  });
  it("push abre pela rota que marca como lida, com o nome da banda", () => {
    expect(pushPayload({ id: "n1", title: "Novo contato: Maria", body: "Casamento" }, "Banda Demo")).toEqual({
      title: "Novo contato: Maria",
      body: "Banda Demo · Casamento",
      url: "/notificacoes/n1/abrir",
      tag: "n1",
    });
  });
});

describe("depoimento de contratante", () => {
  it("vai para quem edita o Marketing e abre o bloco de avaliações do EPK", () => {
    const n = testimonialReceived("Paula");
    expect(n).toMatchObject({ type: "TESTIMONIAL_RECEIVED", title: "Novo depoimento: Paula", href: "/epk#depoimentos" });
    expect(safeInternalHref(n.href)).toBe("/epk#depoimentos");
    const access = { administrativo: "EDIT", financeiro: "EDIT", marketing: "VIEW", configuracoes: "EDIT" } as const;
    expect(receivesNotification(n.type, { isAdmin: false, access })).toBe(false);
    expect(receivesNotification(n.type, { isAdmin: false, access: { ...access, marketing: "EDIT" } })).toBe(true);
  });
});
