import "server-only";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Imagens enviadas pelo app (EPK). Mesmo destino das miniaturas de palco (scripts/storage.mjs):
 * - Supabase Storage, bucket público `media`, só WebP. A chave de serviço nunca sai do servidor.
 * - Local (.local-media/, servido em /media): sempre que o app roda no banco local
 *   (`SERVE_LOCAL_MEDIA=1`, de scripts/with-local-db.mjs), para nunca gravar no storage de produção.
 *
 * O banco guarda o caminho-base; cada tamanho é `<base>-<tamanho>.webp`. O nome tem um trecho
 * aleatório, então trocar a imagem muda a URL (cache de 1 ano sem mostrar a antiga).
 */

const BUCKET = "media";
const LOCAL_DIR = join(process.cwd(), ".local-media");

export type MediaSize = "small" | "large";
const SIZES: MediaSize[] = ["small", "large"];

const isLocal = () => process.env.SERVE_LOCAL_MEDIA === "1";
const filePath = (base: string, size: MediaSize) => `${base}-${size}.webp`;

/** Só a origem: o painel do Supabase mostra a URL com "/rest/v1/", que quebraria o caminho. */
function supabaseOrigin(): string | null {
  try {
    return new URL(process.env.SUPABASE_URL?.trim() ?? "").origin;
  } catch {
    return null;
  }
}

function supabaseConfig(): { origin: string; headers: Record<string, string> } | null {
  const origin = supabaseOrigin();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return origin && key ? { origin, headers: { Authorization: `Bearer ${key}`, apikey: key } } : null;
}

export function isMediaStorageReady(): boolean {
  return isLocal() || supabaseConfig() !== null;
}

/** URL pública de uma imagem guardada. */
export function mediaUrl(base: string, size: MediaSize): string {
  if (isLocal()) return `/media/${filePath(base, size)}`;
  return `${supabaseOrigin() ?? ""}/storage/v1/object/public/${BUCKET}/${filePath(base, size)}`;
}

export async function putMedia(base: string, files: Record<MediaSize, Buffer>): Promise<void> {
  const config = isLocal() ? null : supabaseConfig();
  if (!isLocal() && !config) throw new Error("Storage não configurado (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
  await Promise.all(
    SIZES.map(async (size) => {
      const path = filePath(base, size);
      if (!config) {
        await mkdir(dirname(join(LOCAL_DIR, path)), { recursive: true });
        return writeFile(join(LOCAL_DIR, path), files[size]);
      }
      const res = await fetch(`${config.origin}/storage/v1/object/${BUCKET}/${path}`, {
        method: "POST",
        headers: { ...config.headers, "Content-Type": "image/webp", "cache-control": "31536000" },
        body: new Uint8Array(files[size]),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`Storage: HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
    }),
  );
}

/** Apaga os arquivos de uma imagem. Falha só vai para o log: o registro já saiu do banco. */
export async function deleteMedia(base: string): Promise<void> {
  try {
    if (isLocal()) {
      await Promise.all(SIZES.map((size) => rm(join(LOCAL_DIR, filePath(base, size)), { force: true })));
      return;
    }
    const config = supabaseConfig();
    if (!config) return;
    const res = await fetch(`${config.origin}/storage/v1/object/${BUCKET}`, {
      method: "DELETE",
      headers: { ...config.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: SIZES.map((size) => filePath(base, size)) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (error) {
    console.error("Imagem não removida do storage:", base, error);
  }
}
