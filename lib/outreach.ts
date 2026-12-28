/**
 * Abordagem: mensagens de primeiro contato com casas de show. A banda escreve (ou gera com IA) usando
 * campos entre chaves, que o Fluxo de contatos troca pelos dados da negociação.
 * Puro — coberto por lib/outreach.test.ts.
 */

export const OUTREACH_LIMITS = {
  name: 80,
  body: 2000,
  /** Pedido livre para a IA. */
  brief: 500,
  /** Mensagens por banda. */
  perBand: 50,
  /** Gerações com IA por banda, por dia. */
  aiPerDay: 20,
  /** Gerações com IA somando todas as bandas, por dia: protege a cota gratuita do Gemini. */
  aiPerDayApp: 100,
} as const;

/** Campos que a mensagem aceita, na ordem dos botões do formulário. */
export const OUTREACH_FIELDS = ["casa", "cidade", "banda", "epk"] as const;
export type OutreachField = (typeof OUTREACH_FIELDS)[number];

export const OUTREACH_FIELD_LABELS: Record<OutreachField, string> = {
  casa: "Nome da casa",
  cidade: "Cidade",
  banda: "Nome da banda",
  epk: "Link do EPK",
};

export type OutreachValues = Partial<Record<OutreachField, string | null>>;

const fieldPattern = () => new RegExp(`\\{(${OUTREACH_FIELDS.join("|")})\\}`, "gi");

/** Troca os campos pelos valores. Campo sem valor continua na mensagem (ver `pendingFields`). */
export function fillOutreach(body: string, values: OutreachValues): string {
  return body.replace(fieldPattern(), (raw, key: string) => values[key.toLowerCase() as OutreachField]?.trim() || raw);
}

/** Campos ainda por preencher no texto: com algum deles, a mensagem não está pronta para enviar. */
export function pendingFields(text: string): OutreachField[] {
  const found = new Set(Array.from(text.matchAll(fieldPattern()), (m) => m[1].toLowerCase()));
  return OUTREACH_FIELDS.filter((f) => found.has(f));
}

/** "{casa} e {cidade}" para avisos na tela. */
export function fieldList(fields: OutreachField[]): string {
  return new Intl.ListFormat("pt-BR").format(fields.map((f) => `{${f}}`));
}

/** Link wa.me que já abre a conversa com a mensagem escrita (a pessoa ainda confirma o envio). */
export function whatsappMessageHref(waHref: string, text: string): string {
  return `${waHref}?text=${encodeURIComponent(text)}`;
}

export const OUTREACH_TONES = ["cordial", "descontraido", "formal"] as const;
export type OutreachTone = (typeof OUTREACH_TONES)[number];

export const OUTREACH_TONE_LABELS: Record<OutreachTone, string> = {
  cordial: "Cordial",
  descontraido: "Descontraído",
  formal: "Formal",
};

/**
 * Modelo pronto, sem IA. Nomes entram sem artigo nem "banda" antes: o app não sabe o gênero da casa e
 * muitas bandas já se chamam "Banda …". Sem EPK publicado, não promete o link.
 */
export function starterMessage(hasEpk: boolean): string {
  return [
    "Olá, {casa}! Tudo bem?",
    "Aqui quem fala é {banda}. Gostaríamos de tocar aí em {cidade}.",
    ...(hasEpk ? ["Aqui dá para ver vídeos, fotos e conhecer nosso som: {epk}"] : []),
    "Com quem podemos falar sobre a agenda de shows?",
  ].join("\n\n");
}
