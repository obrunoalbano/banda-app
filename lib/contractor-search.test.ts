import { describe, expect, it } from "vitest";
import {
  bandCardInfo,
  bandInitial,
  buildSearchWhere,
  hiredBy,
  notHiredBy,
  parseSearchFilters,
  searchHref,
  toBandCard,
  type BandCardSource,
} from "./contractor-search";

const home = { state: "PR", city: "Curitiba" };
const venues = [
  { id: "v1", state: "PR", city: "Londrina" },
  { id: "v2", state: "SC", city: "Florianópolis" },
];

describe("parseSearchFilters", () => {
  it("sem nada na URL abre na cidade do cadastro", () => {
    expect(parseSearchFilters({}, { home, venues: [] })).toEqual({ uf: "PR", cidade: "Curitiba" });
    expect(parseSearchFilters({ tipo: "cover" }, { home, venues: [] })).toMatchObject({ uf: "PR", tipo: "COVER" });
  });
  it("com casas abre na primeira, ou na casa pedida", () => {
    expect(parseSearchFilters({}, { home, venues })).toEqual({ uf: "PR", cidade: "Londrina", casa: "v1" });
    expect(parseSearchFilters({ casa: "v2" }, { home, venues })).toMatchObject({ cidade: "Florianópolis", casa: "v2" });
  });
  it("uf na URL vale como a pessoa escolheu; vazio = todos", () => {
    expect(parseSearchFilters({ uf: "", cidade: "Curitiba" }, { home, venues })).toEqual({});
    expect(parseSearchFilters({ uf: "pr" }, { home, venues })).toEqual({ uf: "PR" });
  });
  it("casa só fica marcada com a cidade dela", () => {
    const sp = { uf: "PR", cidade: "Londrina", casa: "v1" };
    expect(parseSearchFilters(sp, { home, venues }).casa).toBe("v1");
    expect(parseSearchFilters({ ...sp, cidade: "Maringá" }, { home, venues }).casa).toBeUndefined();
    expect(parseSearchFilters({ ...sp, casa: "de-outra-conta" }, { home, venues }).casa).toBeUndefined();
  });
  it("valores inválidos são ignorados e a URL volta aos mesmos filtros", () => {
    expect(parseSearchFilters({ uf: "xxx", tipo: "samba", q: ["a"] }, { home, venues: [] })).toEqual({});
    const f = { uf: "SC", cidade: "Florianópolis", casa: "v2", q: "maré", tipo: "AUTORAL" as const };
    const sp = Object.fromEntries(new URL(searchHref(f), "http://x").searchParams);
    expect(parseSearchFilters(sp, { home, venues })).toEqual(f);
  });
});

describe("buildSearchWhere", () => {
  it("sempre só banda que escolheu aparecer, com cidade e não desativada", () => {
    for (const f of [{}, { uf: "PR", cidade: "Curitiba", tipo: "COVER" as const, q: "x" }]) {
      expect(buildSearchWhere(f)).toMatchObject({ contractorSearch: true, disabledAt: null });
    }
    expect(buildSearchWhere({})).toMatchObject({ state: { not: null }, city: { not: null } });
  });
  it("cidade só vale com estado", () => {
    expect(buildSearchWhere({ cidade: "Curitiba" }).city).toEqual({ not: null });
  });
});

describe("bandas contratadas", () => {
  it("saem da busca só para a conta que contratou", () => {
    expect(notHiredBy("c1")).toEqual({ contactRequests: { none: { contractorId: "c1", hiredAt: { not: null } } } });
    expect(hiredBy("c1")).toEqual({ contactRequests: { some: { contractorId: "c1", hiredAt: { not: null } } } });
  });
});

describe("card da banda", () => {
  const band: BandCardSource = {
    slug: "vila-norte",
    name: "Vila Norte",
    state: "PR",
    city: "Curitiba",
    types: ["COVER"],
    publicAgendaEnabled: true,
    logo: { updatedAt: new Date(5) },
    epk: { enabled: true, coverPath: "epk/x" },
    _count: { shows: 3 },
  };
  const urls = { cover: (p: string) => `capa:${p}`, logo: (s: string, at: Date) => `logo:${s}:${at.getTime()}` };

  it("lista fechada: nada além destes campos sai", () => {
    const withSecrets = { ...band, phone: "41 9", responsible: "Rafael", cashOpeningCents: 1 };
    expect(toBandCard(withSecrets, urls)).toEqual({
      slug: "vila-norte",
      name: "Vila Norte",
      state: "PR",
      city: "Curitiba",
      types: ["COVER"],
      imageUrl: "capa:epk/x",
      imageKind: "cover",
      info: "Com EPK, 3 shows na agenda",
    });
  });
  it("EPK e agenda não publicados não aparecem", () => {
    const card = toBandCard(
      { ...band, publicAgendaEnabled: false, epk: { enabled: false, coverPath: "epk/x" } },
      urls,
    );
    expect(card).toMatchObject({ imageUrl: "logo:vila-norte:5", imageKind: "logo", info: "Sem shows na agenda" });
  });
  it("textos", () => {
    expect(bandCardInfo({ hasEpk: false, shows: 1 })).toBe("1 show na agenda");
    expect(bandCardInfo({ hasEpk: true, shows: 0 })).toBe("Com EPK");
    expect(["Banda Varanda", "Os Vizinhos", "Trio", "élan"].map(bandInitial)).toEqual(["V", "V", "T", "É"]);
  });
});
