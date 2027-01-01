import { describe, expect, it } from "vitest";
import {
  adminCreateBandSchema,
  bandCreateSchema,
  bandReviewSchema,
  bandUpdateSchema,
  dealCreateSchema,
  dealUpdateSchema,
  venueUpdateSchema,
  leadIngestSchema,
  leadFormSettingsSchema,
  normalizeLeadIngestBody,
  publicAgendaSchema,
  publicLeadSchema,
  registerSchema,
  showCreateSchema,
  showReviewSchema,
  venueCreateSchema,
} from "./validations";

describe("registerSchema", () => {
  it("normaliza email e faz trim", () => {
    const r = registerSchema.parse({
      name: " Ana ",
      email: " Ana@Exemplo.COM ",
      password: "12345678",
      bandName: " Banda ",
      types: ["COVER"],
      state: "pr",
      city: " Curitiba ",
      phone: "",
    });
    expect(r).toMatchObject({ state: "PR", city: "Curitiba", contractorSearch: false });
    expect(r.email).toBe("ana@exemplo.com");
    expect(r.name).toBe("Ana");
    expect(r.bandName).toBe("Banda");
    expect(r.phone).toBeNull();
  });
  it("rejeita senha curta e nome só com espaços", () => {
    const r = registerSchema.safeParse({ name: "  ", email: "a@b.co", password: "123", bandName: "B", types: ["COVER"] });
    expect(r.success).toBe(false);
  });
  it("sem convite exige o nome e o tipo da banda; com convite não", () => {
    const base = { name: "Ana", email: "a@b.co", password: "12345678" };
    expect(registerSchema.safeParse({ ...base, types: ["COVER"] }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, bandName: "Banda" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, bandName: "Banda", types: [] }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, bandName: "Banda", types: ["COVER"] }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, bandLinkToken: "tok" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, inviteToken: "tok" }).success).toBe(true);
  });
  it("aceita um ou mais tipos da banda e recusa valor desconhecido", () => {
    const base = { name: "Ana", email: "a@b.co", password: "12345678", bandName: "Banda", state: "PR", city: "Curitiba" };
    expect(registerSchema.parse({ ...base, types: ["AUTORAL", "COVER"] }).types).toEqual(["COVER", "AUTORAL"]);
    expect(registerSchema.safeParse({ ...base, types: ["TRIBUTO"] }).success).toBe(false);
  });
});

describe("criar banda (app e painel)", () => {
  it("exige pelo menos um tipo, estado e cidade", () => {
    const place = { state: "PR", city: "Curitiba" };
    const admin = { ...place, name: "Banda", responsible: "Ana", phone: "11", email: "a@b.co" };
    expect(bandCreateSchema.safeParse({ ...place, name: "Banda" }).success).toBe(false);
    expect(bandCreateSchema.safeParse({ ...place, name: "Banda", types: [] }).success).toBe(false);
    expect(bandCreateSchema.safeParse({ name: "Banda", types: ["COVER"] }).success).toBe(false);
    expect(bandCreateSchema.safeParse({ ...place, name: "Banda", types: ["COVER"] }).success).toBe(true);
    expect(adminCreateBandSchema.safeParse(admin).success).toBe(false);
    expect(adminCreateBandSchema.safeParse({ ...admin, types: ["AUTORAL"] }).success).toBe(true);
  });
});

describe("bandUpdateSchema", () => {
  it("aceita um ou mais tipos; ausente = não mexer", () => {
    expect(bandUpdateSchema.parse({ types: ["AUTORAL", "INSTRUMENTAL", "AUTORAL"] })).toEqual({
      types: ["INSTRUMENTAL", "AUTORAL"],
    });
    expect(bandUpdateSchema.parse({ name: " Vila Norte " })).toEqual({ name: "Vila Norte" });
  });

  it("recusa lista vazia e tipo desconhecido", () => {
    expect(bandUpdateSchema.safeParse({ types: [] }).success).toBe(false);
    expect(bandUpdateSchema.safeParse({ types: ["COVER", "TRIBUTO"] }).success).toBe(false);
    expect(bandUpdateSchema.safeParse({ types: null }).success).toBe(false);
  });
});

describe("venueCreateSchema", () => {
  const base = { name: "Bar", responsible: "Zé", phone: "11", city: "Santos", state: "sp" };
  it("UF em maiúscula, email opcional, instagram vazio vira null", () => {
    const r = venueCreateSchema.parse({ ...base, email: "", instagram: "  " });
    expect(r.state).toBe("SP");
    expect(r.email).toBe("");
    expect(r.instagram).toBeNull();
  });
  it("cachê precisa ser inteiro em centavos", () => {
    expect(venueCreateSchema.safeParse({ ...base, valorCacheCents: 10.5 }).success).toBe(false);
    expect(venueCreateSchema.safeParse({ ...base, valorCacheCents: -1 }).success).toBe(false);
    expect(venueCreateSchema.safeParse({ ...base, valorCacheCents: 150000 }).success).toBe(true);
  });
  it("rejeita UF inválida", () => {
    expect(venueCreateSchema.safeParse({ ...base, state: "São Paulo" }).success).toBe(false);
  });
});

describe("showCreateSchema", () => {
  const base = { date: "2026-12-15", time: "21:00" };
  it("evento particular exige cidade e UF", () => {
    const r = showCreateSchema.safeParse({ ...base, venueId: null });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.map((i) => i.path[0])).toEqual(["privateCity", "privateState"]);
    }
  });
  it("show em casa não exige cidade", () => {
    expect(showCreateSchema.safeParse({ ...base, venueId: "abc" }).success).toBe(true);
  });
  it("venueId vazio conta como evento particular", () => {
    expect(showCreateSchema.safeParse({ ...base, venueId: "", privateCity: "X", privateState: "SP" }).success).toBe(true);
  });
  it("horário inválido", () => {
    expect(showCreateSchema.safeParse({ ...base, venueId: "abc", time: "25:00" }).success).toBe(false);
  });
});

describe("ingestão de leads (contrato externo)", () => {
  it("aceita aliases legados phone/message", () => {
    const r = leadIngestSchema.parse(
      normalizeLeadIngestBody({ name: "Maria", email: "M@X.COM", phone: 11999, message: "Oi" }),
    );
    expect(r).toMatchObject({ email: "m@x.com", whatsapp: "11999", eventDescription: "Oi" });
  });
  it("campos novos têm prioridade sobre os aliases", () => {
    const r = leadIngestSchema.parse(
      normalizeLeadIngestBody({ name: "M", email: "m@x.com", whatsapp: "1", phone: "2" }),
    );
    expect(r.whatsapp).toBe("1");
  });
  it("string vazia vira null", () => {
    expect(leadIngestSchema.parse({ name: "M", email: "m@x.com", city: "" }).city).toBeNull();
  });
});


describe("campos públicos do show", () => {
  const base = { date: "2026-12-15", time: "21:00", venueId: "v1" };
  it("ticketUrl precisa ser http(s); vazio vira null", () => {
    expect(showCreateSchema.safeParse({ ...base, ticketUrl: "ingressos.com" }).success).toBe(false);
    expect(showCreateSchema.safeParse({ ...base, ticketUrl: "javascript:alert(1)" }).success).toBe(false);
    const ok = showCreateSchema.parse({ ...base, ticketUrl: "https://sympla.com.br/evento" });
    expect(ok.ticketUrl).toBe("https://sympla.com.br/evento");
    expect(showCreateSchema.parse({ ...base, ticketUrl: "" }).ticketUrl).toBeNull();
  });
});

describe("publicAgendaSchema", () => {
  it("normaliza e valida o slug", () => {
    expect(publicAgendaSchema.parse({ slug: "  Os-Incriveis " }).slug).toBe("os-incriveis");
    expect(publicAgendaSchema.safeParse({ slug: "api" }).success).toBe(false);
    expect(publicAgendaSchema.safeParse({ slug: "os incriveis" }).success).toBe(false);
  });
});

describe("formulário público", () => {
  it("normaliza e deduplica domínios; ignora linhas vazias", () => {
    const r = leadFormSettingsSchema.parse({ allowedOrigins: ["meusite.com.br", "https://meusite.com.br/contato", " ", "www.meusite.com.br"] });
    expect(r.allowedOrigins).toEqual(["https://meusite.com.br", "https://www.meusite.com.br"]);
  });
  it("rejeita domínio inválido e mais de 10", () => {
    expect(leadFormSettingsSchema.safeParse({ allowedOrigins: ["meusite"] }).success).toBe(false);
    expect(leadFormSettingsSchema.safeParse({ allowedOrigins: Array.from({ length: 11 }, (_, i) => `s${i}.com`) }).success).toBe(false);
  });
  it("envio público não aceita metadata e mantém honeypot/token", () => {
    const r = publicLeadSchema.parse({ name: "Ana", email: "A@X.COM", website: "", formToken: "t", metadata: { x: 1 } });
    expect(r).toMatchObject({ email: "a@x.com", website: "", formToken: "t" });
    expect("metadata" in r).toBe(false);
  });
});

describe("Fluxo de contatos", () => {
  it("inclui contato OU palco (nunca os dois)", () => {
    expect(dealCreateSchema.safeParse({ leadId: "l1" }).success).toBe(true);
    expect(dealCreateSchema.safeParse({ stageId: "s1" }).success).toBe(true);
    expect(dealCreateSchema.safeParse({ leadId: "l1", stageId: "s1" }).success).toBe(false);
    expect(dealCreateSchema.safeParse({}).success).toBe(false);
  });
  it("etapa válida", () => {
    expect(dealUpdateSchema.safeParse({ step: "GANHOU" }).success).toBe(true);
    expect(dealUpdateSchema.safeParse({ step: "FECHADO" }).success).toBe(false);
    expect(dealUpdateSchema.safeParse({}).success).toBe(false);
  });
  it("observações: texto livre; vazio apaga", () => {
    expect(dealUpdateSchema.parse({ notes: "  Ligar sexta  " })).toEqual({ notes: "Ligar sexta" });
    expect(dealUpdateSchema.parse({ notes: "" })).toEqual({ notes: null });
    expect(dealUpdateSchema.safeParse({ notes: "x".repeat(5001) }).success).toBe(false);
  });
  it("dealId só na criação da casa", () => {
    expect(venueUpdateSchema.parse({ dealId: "d1", name: "X" })).toEqual({ name: "X" });
  });
});

describe("avaliação de banda contratada", () => {
  it("nota de 0 a 5, inteira; 0 é diferente de sem nota", () => {
    for (const stars of [0, 5, null]) {
      expect(bandReviewSchema.parse({ bandId: "b", stars })).toEqual({ bandId: "b", stars, quote: null, role: null });
    }
    for (const stars of [-1, 6, 4.5, "5"]) expect(bandReviewSchema.safeParse({ bandId: "b", stars }).success).toBe(false);
  });
  it("depoimento vazio vira null e respeita o limite", () => {
    expect(bandReviewSchema.parse({ bandId: "b", stars: 3, quote: "  ", role: " Casa " })).toMatchObject({
      quote: null,
      role: "Casa",
    });
    expect(bandReviewSchema.safeParse({ bandId: "b", stars: 3, quote: "x".repeat(601) }).success).toBe(false);
  });
});

describe("avaliação pelo link do show", () => {
  it("nota obrigatória (0 vale); depoimento exige o nome", () => {
    expect(showReviewSchema.parse({ stars: 0 })).toEqual({ stars: 0, quote: null, author: null, role: null });
    expect(showReviewSchema.safeParse({ stars: null }).success).toBe(false);
    expect(showReviewSchema.safeParse({ stars: 5, quote: "Ótimos" }).success).toBe(false);
    expect(showReviewSchema.safeParse({ stars: 5, quote: "Ótimos", author: "Paula" }).success).toBe(true);
  });
});

describe("banda na busca de contratantes", () => {
  const band = { name: "X", types: ["COVER"], state: "PR", city: "Curitiba" };
  it("precisa de telefone com DDD", () => {
    expect(bandCreateSchema.safeParse({ ...band, contractorSearch: true }).success).toBe(false);
    expect(bandCreateSchema.safeParse({ ...band, contractorSearch: true, bandPhone: "9999-0000" }).success).toBe(false);
    expect(bandCreateSchema.safeParse({ ...band, contractorSearch: true, bandPhone: "(41) 99999-0000" }).success).toBe(true);
    expect(bandCreateSchema.safeParse(band).success).toBe(true);
  });
});
