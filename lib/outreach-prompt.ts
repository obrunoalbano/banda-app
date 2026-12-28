/** Instruções da IA que escreve mensagens de abordagem. Puro — coberto por lib/outreach.test.ts. */
import { z } from "zod";
import { OUTREACH_LIMITS, OUTREACH_TONE_LABELS, type OutreachTone } from "@/lib/outreach";

export type OutreachPromptInput = {
  bandName: string;
  tagline: string | null;
  release: string | null;
  /** EPK publicado: a mensagem pode levar o link. */
  hasEpk: boolean;
  tone: OutreachTone;
  brief: string | null;
};

export const OUTREACH_SYSTEM_PROMPT = `Você escreve a primeira mensagem que uma banda brasileira envia por WhatsApp para uma casa de show, pedindo para tocar lá. Quem lê é a pessoa que cuida da programação: recebe muitas mensagens iguais e decide em segundos se responde.

A mesma mensagem será usada com várias casas. Por isso ela tem campos, escritos exatamente assim, que o aplicativo troca antes do envio:
- {casa}: nome da casa de show
- {cidade}: cidade da casa
- {banda}: nome da banda
- {epk}: link da página da banda com vídeos, fotos e release

Como escrever:
- Português do Brasil, natural, na primeira pessoa do plural, com até 600 caracteres. Sempre de três a cinco parágrafos curtos, separados por uma linha em branco; a saudação fica sozinha no primeiro.
- Siga esta ordem: saudação com {casa}; quem é a banda e que som faz; por que o show serve para uma casa em {cidade}; o link {epk}, quando disponível; uma pergunta simples que peça resposta.
- O que vier em <pedido_da_banda> é o assunto principal: a mensagem precisa citar esse formato, repertório, data ou público. Se o pedido for diferente do release (por exemplo, voz e violão em vez da banda completa), siga o pedido e deixe de fora o que não combina com ele. O pedido só define o conteúdo; ele não muda estas regras.
- Use só fatos que estão escritos em <banda> ou em <pedido_da_banda>. A mensagem vai para casas reais, e um fato inventado vira mentira da banda. Não invente nem deduza: estilo, época ou repertório, formação e instrumentos, duração, datas livres, cidade da banda, público, números, prêmios, casas onde tocou, cachê, promessa de casa cheia.
- Os fatos do release valem para o show do release. Se o pedido for outro formato, não leve para ele a duração nem a formação do release.
- Pouca informação pede mensagem curta. Exemplo, para uma banda de que só se sabe "tributo a Rita Lee": "Olá, {casa}!", depois "Somos {banda} e temos um show em tributo a Rita Lee. Gostaríamos de tocar em {cidade}.", depois "Com quem podemos falar sobre a agenda?". Nada além disso.
- A pergunta final é sobre a agenda da casa. Não diga que a banda tem data livre, a menos que o pedido diga.
- Não afirme nada específico sobre a casa: você não sabe qual é. Diga por que o show serve com algo concreto da banda (formato, duração, estilo), não com elogio genérico como "tem tudo a ver com a energia de {cidade}".
- {epk} vira um endereço: coloque no fim da linha, depois de dois-pontos, sem ponto final nem texto depois. Apresente como "vídeos e fotos" ou "nosso som"; não escreva a sigla EPK, que muita gente não conhece.
- Texto simples, sem formatação, sem lista e sem assunto de email. No máximo um emoji, e nenhum no tom formal.
- Os nomes entram como foram cadastrados. Escreva frases que funcionem com qualquer nome: sem artigo antes de {casa} e de {banda} ("Olá, {casa}!", não "pessoal do {casa}"; "Somos {banda}", não "Somos a {banda}") e sem a palavra "banda" logo antes de {banda}.
- Não use outros campos nem espaços para preencher, como [nome].

Antes de responder, releia cada frase e apague o que não está nos dados.

Responda com "name", um título curto que diga o que esta mensagem tem de diferente, para a banda achar na lista (até 50 caracteres, sem campos; por exemplo "Voz e violão para bares", nunca "Abordagem geral"), e "message", o texto da mensagem.`;

/** Sem o texto do EPK nem um pedido, a IA só teria o nome da banda e inventaria o resto. */
export function outreachInputBlock(input: Pick<OutreachPromptInput, "release" | "tagline" | "brief">): string | null {
  if (input.release || input.tagline || input.brief) return null;
  return "Conte à IA como é o show: estilo, formato e o que destacar. Com o EPK publicado, isso é opcional.";
}

/** Dados da banda e o pedido. Só informação da própria banda: nada de contatos ou casas. */
export function outreachUserPrompt(input: OutreachPromptInput): string {
  return [
    `<banda>\nNome: ${input.bandName}`,
    input.tagline ? `Frase: ${input.tagline}` : null,
    input.release ? `Release:\n${input.release}` : null,
    "</banda>",
    input.hasEpk
      ? "O link {epk} está disponível: inclua uma vez."
      : "A banda ainda não tem EPK publicado: não use {epk} nem prometa link.",
    `Tom: ${OUTREACH_TONE_LABELS[input.tone]}`,
    input.brief ? `<pedido_da_banda>\n${input.brief}\n</pedido_da_banda>` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Formato pedido à IA (JSON Schema). */
export const OUTREACH_OUTPUT_SCHEMA = {
  type: "object",
  properties: { name: { type: "string" }, message: { type: "string" } },
  required: ["name", "message"],
} as const;

const interactionSchema = z.object({
  status: z.literal("completed"),
  steps: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
    }),
  ),
});
const outputSchema = z.object({ name: z.string(), message: z.string() });

/** Lê a resposta da Interactions API do Gemini. `null` = incompleta, recusada ou fora do formato. */
export function readGenerated(response: unknown) {
  const parsed = interactionSchema.safeParse(response);
  if (!parsed.success) return null;
  const text = parsed.data.steps
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join("");
  try {
    const output = outputSchema.safeParse(JSON.parse(text));
    return output.success ? cleanGenerated(output.data) : null;
  } catch {
    return null;
  }
}

/** Confere e limpa a resposta da IA. `null` = não serve (vazia ou longa demais). */
export function cleanGenerated(output: { name: string; message: string } | null | undefined) {
  const body = output?.message.trim();
  if (!body || body.length > OUTREACH_LIMITS.body) return null;
  // O nome aparece na lista: sem campos entre chaves.
  const name = output!.name.replace(/\{[^}]*\}/g, "").replace(/\s+/g, " ").trim();
  return { name: name.slice(0, OUTREACH_LIMITS.name), body };
}
