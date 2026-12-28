import { describe, expect, it, vi } from "vitest";
import {
  fetchVideoInfo,
  isValidVideoRef,
  parseVideoLink,
  safeVideoThumbnail,
  videoEmbedUrl,
  videoPageUrl,
} from "./video-link";

const yt = { provider: "YOUTUBE" as const, videoId: "dQw4w9WgXcQ", videoHash: null };

describe("parseVideoLink", () => {
  it.each([
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
    "https://youtu.be/dQw4w9WgXcQ?si=abc",
    "youtu.be/dQw4w9WgXcQ",
    "https://m.youtube.com/watch?list=PL1&v=dQw4w9WgXcQ",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/live/dQw4w9WgXcQ?feature=share",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  ])("YouTube: %s", (link) => expect(parseVideoLink(link)).toEqual(yt));

  it.each([
    ["https://vimeo.com/76979871", "76979871", null],
    ["https://vimeo.com/76979871/abcdef1234?share=copy", "76979871", "abcdef1234"],
    ["https://player.vimeo.com/video/76979871?h=abcdef1234", "76979871", "abcdef1234"],
    ["https://vimeo.com/channels/staffpicks/76979871", "76979871", null],
  ])("Vimeo: %s", (link, videoId, videoHash) =>
    expect(parseVideoLink(link)).toEqual({ provider: "VIMEO", videoId, videoHash }),
  );

  it.each([
    "",
    "não é link",
    "https://www.youtube.com/@banda",
    "https://www.youtube.com/watch?v=curto",
    "https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ",
    "https://vimeo.com/minhabanda",
    "javascript:alert(1)",
    "https://www.instagram.com/reel/abc",
  ])("recusa: %s", (link) => expect(parseVideoLink(link)).toBeNull());
});

describe("URLs montadas", () => {
  it("página e player", () => {
    expect(videoPageUrl(yt)).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(videoEmbedUrl(yt)).toContain("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?");
    const vimeo = { provider: "VIMEO" as const, videoId: "76979871", videoHash: "abcdef1234" };
    expect(videoPageUrl(vimeo)).toBe("https://vimeo.com/76979871/abcdef1234");
    expect(videoEmbedUrl(vimeo)).toContain("&h=abcdef1234");
  });

  it("confere serviço e ID vindos do navegador", () => {
    expect(isValidVideoRef(yt)).toBe(true);
    expect(isValidVideoRef({ ...yt, provider: "VIMEO" })).toBe(false);
    expect(isValidVideoRef({ ...yt, videoId: "../../evil00" })).toBe(false);
  });

  it("só aceita capa dos CDNs dos dois serviços", () => {
    expect(safeVideoThumbnail("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg")).toBeTruthy();
    expect(safeVideoThumbnail("https://i.vimeocdn.com/video/452001751-8216e0571c-d_1280?region=us")).toBeTruthy();
    expect(safeVideoThumbnail("https://evil.test/i.ytimg.com/vi/a/b.jpg")).toBeNull();
    expect(safeVideoThumbnail('https://i.vimeocdn.com/video/1"onerror=')).toBeNull();
  });
});

describe("fetchVideoInfo", () => {
  /** oEmbed com as medidas dadas; só as capas listadas existem. */
  const fake = (size: { width: number; height: number }, thumbs: string[]) =>
    vi.fn(async (url: unknown, init?: RequestInit) =>
      init?.method === "HEAD"
        ? new Response(null, { status: thumbs.some((t) => String(url).endsWith(`/${t}.jpg`)) ? 200 : 404 })
        : Response.json({ title: " Ao vivo ", ...size }),
    );
  const info = (f: ReturnType<typeof fake>) => fetchVideoInfo(yt, f as unknown as typeof fetch);
  const wide = { width: 200, height: 113 };
  const tall = { width: 113, height: 200 };

  it("horizontal: capa HD quando existe e a padrão quando não", async () => {
    expect(await info(fake(wide, ["maxresdefault", "oar2"]))).toMatchObject({
      title: "Ao vivo",
      vertical: false,
      thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
    });
    expect((await info(fake(wide, [])))?.thumbnailUrl).toMatch(/hqdefault/);
  });

  it("vertical: consulta como Short e prefere a capa em pé", async () => {
    const f = fake(tall, ["oar2", "maxresdefault"]);
    expect(await info(f)).toMatchObject({
      vertical: true,
      thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/oar2.jpg",
    });
    expect(decodeURIComponent(String(f.mock.calls[0][0]))).toContain("youtube.com/shorts/dQw4w9WgXcQ");
    expect((await info(fake(tall, ["maxresdefault"])))?.thumbnailUrl).toMatch(/maxresdefault/);
  });

  it("quadrado ou sem medidas fica no quadro horizontal", async () => {
    expect((await info(fake({ width: 200, height: 200 }, [])))?.vertical).toBe(false);
    expect((await info(fake({} as typeof wide, [])))?.vertical).toBe(false);
  });

  it("vídeo privado ou inexistente → null; serviço fora do ar → erro", async () => {
    const status = (code: number) => (async () => new Response("", { status: code })) as unknown as typeof fetch;
    expect(await fetchVideoInfo(yt, status(401))).toBeNull();
    await expect(fetchVideoInfo(yt, status(500))).rejects.toThrow();
  });
});
