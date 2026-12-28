import "server-only";
import { randomBytes } from "node:crypto";
import type { NextResponse } from "next/server";
import sharp from "sharp";
import { jsonError } from "@/lib/api";
import { EPK_IMAGE, EPK_LIMITS, type EpkImageKind } from "@/lib/epk";
import { isMediaStorageReady, putMedia } from "@/lib/media-storage";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";

export type StoredImage = { path: string; width: number; height: number };

/**
 * Recebe uma imagem do EPK (corpo = arquivo já reduzido no navegador), converte para WebP em dois
 * tamanhos e grava no storage. Reprocessar com o sharp também confere que é mesmo uma imagem e
 * descarta metadados (localização da câmera).
 */
export async function receiveEpkImage(
  request: Request,
  bandId: string,
  kind: EpkImageKind,
): Promise<{ ok: true; image: StoredImage } | { ok: false; response: NextResponse }> {
  const fail = (status: number, error: string) => ({ ok: false as const, response: jsonError(status, error) });

  if (!isMediaStorageReady()) {
    console.error("EPK: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não definidas");
    return fail(503, "O envio de fotos está indisponível no momento.");
  }
  const limited = rateLimit(`epk-image:${bandId}`, RATE_LIMITS.epkImage);
  if (!limited.ok) return fail(429, "Muitos envios seguidos. Tente de novo mais tarde.");

  const type = request.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!(EPK_LIMITS.acceptedTypes as readonly string[]).includes(type)) {
    return fail(415, "Formato não aceito. Use JPG, PNG ou WebP.");
  }
  const tooBig = "Imagem muito grande. Use um arquivo menor.";
  if (Number(request.headers.get("content-length") ?? "0") > EPK_LIMITS.maxUploadBytes) return fail(413, tooBig);
  const input = Buffer.from(await request.arrayBuffer());
  if (input.length > EPK_LIMITS.maxUploadBytes) return fail(413, tooBig);

  const { small, large, minWidth } = EPK_IMAGE[kind];
  let files: { small: Buffer; large: Buffer };
  let size: { width: number; height: number };
  try {
    // `rotate()` sem argumento aplica a orientação da câmera antes de o EXIF ser descartado.
    const source = sharp(input, { limitInputPixels: 50_000_000 }).rotate();
    const resize = (side: number) =>
      source
        .clone()
        .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
    const [s, l] = await Promise.all([resize(small), resize(large)]);
    files = { small: s.data, large: l.data };
    size = { width: l.info.width, height: l.info.height };
  } catch {
    return fail(400, "Não foi possível ler a imagem. Tente outro arquivo.");
  }
  if (size.width < minWidth) {
    return fail(400, `Imagem pequena demais: ela precisa ter pelo menos ${minWidth} pixels de largura.`);
  }

  const path = `epk/${bandId}/${kind}-${randomBytes(8).toString("hex")}`;
  try {
    await putMedia(path, files);
  } catch (error) {
    console.error("EPK: falha ao gravar imagem", error);
    return fail(502, "Não foi possível guardar a imagem agora. Tente de novo.");
  }
  return { ok: true, image: { path, ...size } };
}
