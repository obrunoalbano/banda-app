import { NextResponse } from "next/server";
import { refundAiGeneration, takeAiGeneration } from "@/lib/ai-quota";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { OUTREACH_LIMITS } from "@/lib/outreach";
import { generateOutreach, isOutreachAiEnabled, OutreachAiError } from "@/lib/outreach-ai";
import { outreachInputBlock } from "@/lib/outreach-prompt";
import { FREE_LIMITS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { outreachGenerateSchema } from "@/lib/validations";

export const maxDuration = 60;

const FAILED = "Não foi possível gerar a mensagem agora. Tente de novo ou use o modelo pronto.";
const APP_QUOTA = "O limite gratuito de IA do app foi atingido. Tente mais tarde, escreva a mensagem ou use o modelo pronto.";

/** Escreve uma abordagem com IA a partir dos dados da banda. Não grava: a tela mostra para revisar e salvar. */
export const POST = withBand(async (request, { bandId, plan }) => {
  if (!isOutreachAiEnabled()) return jsonError(503, "A geração com IA está indisponível no momento.");
  const limited = rateLimit(`outreach-ai:${bandId}`, RATE_LIMITS.outreachAi);
  if (!limited.ok) return jsonError(429, "Muitas mensagens geradas seguidas. Aguarde um minuto.");
  const parsed = await parseBody(request, outreachGenerateSchema);
  if (!parsed.ok) return parsed.response;

  const band = await prisma.band.findUniqueOrThrow({
    where: { id: bandId },
    select: { name: true, epk: { select: { enabled: true, tagline: true, release: true } } },
  });
  // O Google pode usar o que recebe: frase e release só vão depois de publicados no EPK.
  const epk = band.epk?.enabled ? band.epk : null;
  const input = {
    bandName: band.name,
    tagline: epk?.tagline ?? null,
    release: epk?.release ?? null,
    hasEpk: !!epk,
    ...parsed.data,
  };
  const blocked = outreachInputBlock(input);
  if (blocked) return jsonError(400, blocked);
  const reserved = await takeAiGeneration(bandId, plan);
  if (!reserved.ok) {
    return jsonError(
      429,
      reserved.reason === "app"
        ? APP_QUOTA
        : reserved.reason === "semana"
          ? `No plano Grátis, a banda gera ${FREE_LIMITS.aiPerWeek} mensagens com IA por semana. Na segunda-feira dá para gerar mais.`
          : `A banda já gerou ${OUTREACH_LIMITS.aiPerDay} mensagens hoje. Amanhã dá para gerar mais.`,
    );
  }
  let quota = false;

  try {
    const message = await generateOutreach(input);
    if (message) return NextResponse.json(message);
  } catch (error) {
    quota = error instanceof OutreachAiError && error.quota;
    // Só tipo e status no log: nada do pedido nem da resposta.
    console.error("[abordagem] falha na IA:", error instanceof OutreachAiError ? error.message : "erro inesperado");
  }
  await refundAiGeneration(bandId, reserved.day);
  return quota ? jsonError(429, APP_QUOTA) : jsonError(502, FAILED);
}, "marketing");
