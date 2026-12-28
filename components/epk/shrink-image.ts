import { fitWithin } from "@/lib/band-logo";
import { EPK_LIMITS } from "@/lib/epk";

/**
 * Reduz a foto no navegador antes do envio (JPEG): a foto do celular tem 5–15 MB e a Vercel recusa
 * corpos acima de 4,5 MB. Os tamanhos finais (WebP) são gerados no servidor.
 */
export async function shrinkImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [side, quality] of [[2600, 0.9], [2400, 0.8], [1800, 0.7]]) {
      const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, side, side);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      // JPEG não tem transparência: sem isto, PNG recortado sairia com fundo preto.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= EPK_LIMITS.maxUploadBytes) return blob;
    }
    throw new Error("Imagem não coube no limite");
  } finally {
    URL.revokeObjectURL(url);
  }
}
