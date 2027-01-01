import { describe, expect, it } from "vitest";
import {
  freeEpk,
  epkPublishBlock,
  isSameSet,
  missingEpkSections,
  photoRows,
  photoWidths,
  releaseParagraphs,
  videoBlocks,
} from "./epk";

describe("release", () => {
  it("separa parágrafos e ignora linhas vazias", () => {
    expect(releaseParagraphs("Um\r\n\r\n  Dois  \n\n")).toEqual(["Um", "Dois"]);
    expect(releaseParagraphs(null)).toEqual([]);
  });
});

describe("seções e publicação", () => {
  const empty = { tagline: null, hasCover: false, release: null, photos: 0, videos: 0, testimonials: 0 };
  it("lista o que falta; capa exige foto e frase", () => {
    expect(missingEpkSections(empty)).toEqual(["capa", "release", "videos", "fotos", "depoimentos"]);
    expect(missingEpkSections({ ...empty, hasCover: true, release: "x", photos: 1, videos: 1, testimonials: 1 })).toEqual([
      "capa",
    ]);
  });
  it("publicar exige foto de capa e release", () => {
    expect(epkPublishBlock({ hasCover: false, release: "  " })).toBe(
      "Antes de publicar, adicione a foto de capa e o release.",
    );
    expect(epkPublishBlock({ hasCover: true, release: null })).toBe("Antes de publicar, adicione o release.");
    expect(epkPublishBlock({ hasCover: true, release: "Texto" })).toBeNull();
  });
});

describe("fotos", () => {
  const ratios = [1.5, 0.667, 0.8, 1.778, 1.5];
  it("mantém todas as fotos, na ordem, com linhas equilibradas", () => {
    expect(photoRows(ratios, 3.2).map((r) => r.count)).toEqual([3, 2]);
    expect(photoRows(ratios, 1.6).map((r) => r.count)).toEqual([1, 2, 1, 1]);
    expect(photoRows([], 3)).toEqual([]);
  });

  it("nenhuma linha passa de 100%", () => {
    const widths = photoWidths(ratios, "wide");
    expect(widths).toHaveLength(5);
    for (const { start, count } of photoRows(ratios, 3.2)) {
      const row = widths.slice(start, start + count).map((w) => /calc\(([\d.]+)% - ([\d.]+)px\)/.exec(w)!);
      expect(row.reduce((a, m) => a + Number(m[1]), 0)).toBeLessThanOrEqual(100);
      expect(row.reduce((a, m) => a + Number(m[2]), 0)).toBeGreaterThanOrEqual((count - 1) * 14);
    }
  });

  it("uma foto em pé sozinha não ocupa a largura toda no computador", () => {
    expect(photoWidths([0.66], "wide")).toEqual(["calc(30% - 0px)"]);
  });
});

describe("vídeos", () => {
  it.each([
    [0, []],
    [1, ["solo"]],
    [2, ["pair"]],
    [3, ["feature"]],
    [4, ["pair", "pair"]],
    [5, ["feature", "pair"]],
    [6, ["feature", "trio"]],
  ])("%i vídeos", (n, types) => {
    const list = Array.from({ length: n }, (_, i) => ({ i, vertical: false }));
    const blocks = videoBlocks(list);
    expect(blocks.map((b) => b.type)).toEqual(types);
    expect(blocks.flatMap((b) => b.videos)).toEqual(list);
  });

  it("verticais ficam juntos; o formato do primeiro vídeo vem antes", () => {
    const [w1, t1, w2, t2] = [false, true, false, true].map((vertical, i) => ({ i, vertical }));
    expect(videoBlocks([w1, t1, w2, t2])).toEqual([
      { type: "pair", videos: [w1, w2] },
      { type: "tall", videos: [t1, t2] },
    ]);
    expect(videoBlocks([t1, w1]).map((b) => b.type)).toEqual(["tall", "solo"]);
    expect(videoBlocks([t1, t2]).map((b) => b.type)).toEqual(["tall"]);
  });
});

describe("isSameSet", () => {
  it("recusa ids faltando, sobrando ou repetidos", () => {
    expect(isSameSet(["b", "a"], ["a", "b"])).toBe(true);
    expect(isSameSet(["a"], ["a", "b"])).toBe(false);
    expect(isSameSet(["a", "a"], ["a", "b"])).toBe(false);
    expect(isSameSet(["a", "c"], ["a", "b"])).toBe(false);
  });
});

describe("freeEpk", () => {
  it("deixa só o primeiro vídeo e tira fotos e depoimentos, sem mexer no original", () => {
    const epk = { release: "Oi", photos: [1, 2], videos: ["a", "b"], testimonials: ["x"], contractorTestimonials: ["y"] };
    expect(freeEpk(epk)).toEqual({ release: "Oi", photos: [], videos: ["a"], testimonials: [], contractorTestimonials: [] });
    expect(epk.videos).toHaveLength(2);
  });
});
