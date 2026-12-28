import "server-only";
import {
  OUTREACH_OUTPUT_SCHEMA,
  OUTREACH_SYSTEM_PROMPT,
  outreachUserPrompt,
  readGenerated,
  type OutreachPromptInput,
} from "@/lib/outreach-prompt";

/**
 * Gemini, plano gratuito. O Google pode usar o que é enviado para melhorar os produtos dele: mande só
 * texto que a banda já divulga (ver docs/modulos-marketing.md §5.0). O primeiro é o mais rápido; o
 * segundo entra quando ele está sem cota (a cota é por modelo), lento ou fora do ar. O 3.8 Flash ficou
 * de fora: no plano gratuito vivia sobrecarregado (503 ou mais de 50 s, dez/2026).
 * Os tempos somados cabem no maxDuration da rota (60 s).
 */
const MODELS = [
  { id: "gemini-3.5-flash-lite", timeoutMs: 15_000 },
  { id: "gemini-3.5-flash", timeoutMs: 35_000 },
] as const;

/** Falha da API. `quota` = nenhum modelo tinha cota. */
export class OutreachAiError extends Error {
  constructor(
    readonly status: number | null,
    readonly quota: boolean,
  ) {
    super(`Gemini: ${status ?? "sem resposta"}`);
    this.name = "OutreachAiError";
  }
}

/** Sem a chave, a tela esconde a geração com IA (escrever e o modelo pronto continuam). */
export function isOutreachAiEnabled(): boolean {
  return !!process.env.GEMINI_API_KEY?.trim();
}

async function callGemini(model: (typeof MODELS)[number], input: OutreachPromptInput): Promise<unknown> {
  const base = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
  let response: Response;
  try {
    response = await fetch(`${base}/v1beta/interactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(),
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify({
        model: model.id,
        system_instruction: OUTREACH_SYSTEM_PROMPT,
        input: outreachUserPrompt(input),
        response_format: { type: "text", mime_type: "application/json", schema: OUTREACH_OUTPUT_SCHEMA },
        // Texto curto: pensar pouco responde mais rápido.
        generation_config: { thinking_level: "low" },
        // Não guarda a conversa no projeto do Google.
        store: false,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(model.timeoutMs),
    });
    if (response.ok) return await response.json();
  } catch {
    throw new OutreachAiError(null, false);
  }
  throw new OutreachAiError(response.status, response.status === 429);
}

/** Escreve uma mensagem de abordagem. `null` = a IA não devolveu um texto que sirva. Lança em falha da API. */
export async function generateOutreach(input: OutreachPromptInput): Promise<{ name: string; body: string } | null> {
  const failures: OutreachAiError[] = [];
  for (const model of MODELS) {
    try {
      return readGenerated(await callGemini(model, input));
    } catch (error) {
      if (!(error instanceof OutreachAiError)) throw error;
      // Pedido inválido ou chave recusada: o outro modelo falharia igual.
      if (error.status === 400 || error.status === 401 || error.status === 403) throw error;
      failures.push(error);
    }
  }
  throw new OutreachAiError(failures.at(-1)!.status, failures.every((f) => f.quota));
}
