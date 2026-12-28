import { NextResponse } from "next/server";
import { jsonError, parseBody, withBand } from "@/lib/api";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { epkVideoLookupSchema } from "@/lib/validations";
import { fetchVideoInfo, parseVideoLink } from "@/lib/video-link";

/** Título e capa de um vídeo pelo link (YouTube ou Vimeo). Não grava: a tela salva a lista. */
export const POST = withBand(async (request, { bandId }) => {
  const limited = rateLimit(`epk-video:${bandId}`, RATE_LIMITS.epkVideo);
  if (!limited.ok) return jsonError(429, "Muitas buscas seguidas. Aguarde um minuto.");

  const parsed = await parseBody(request, epkVideoLookupSchema);
  if (!parsed.ok) return parsed.response;
  const ref = parseVideoLink(parsed.data.url);
  if (!ref) return jsonError(400, "Link inválido. Use o link de um vídeo do YouTube ou do Vimeo.");

  try {
    const video = await fetchVideoInfo(ref);
    if (!video) {
      return jsonError(404, "Vídeo não encontrado. Ele precisa ser público e permitir incorporação em outros sites.");
    }
    return NextResponse.json(video);
  } catch {
    return jsonError(502, "Não foi possível falar com o serviço de vídeo agora. Tente de novo.");
  }
}, "marketing");
