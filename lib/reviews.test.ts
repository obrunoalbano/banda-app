import { describe, expect, it } from "vitest";
import { averageLabel, groupHiredBands, ratingCountLabel, reviewOpensOn, reviewRequestText, testimonialChanged } from "./reviews";

const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const today = day("2027-01-10");

describe("média", () => {
  it("uma casa decimal, com vírgula", () => {
    expect(averageLabel(14 / 3)).toBe("4,7");
    expect(averageLabel(5)).toBe("5,0");
    expect(averageLabel(0)).toBe("0,0");
  });
  it("singular e plural", () => {
    expect(ratingCountLabel(1)).toBe("1 avaliação de contratante");
    expect(ratingCountLabel(2)).toBe("2 avaliações de contratantes");
  });
});

it("mensagem com o link do show", () => {
  expect(reviewRequestText({ band: "Banda Demo", date: "10/01/2027", url: "https://x/avaliar/t" })).toBe(
    "Banda Demo: como foi o show de 10/01/2027? Conte pra gente, é rapidinho: https://x/avaliar/t",
  );
});

describe("testimonialChanged", () => {
  const before = { quote: "Ótimos", role: "Casa do Porto" };
  it("texto ou assinatura nova pede outro aceite", () => {
    expect(testimonialChanged(null, before)).toBe(true);
    expect(testimonialChanged(before, { ...before, quote: "Muito bons" })).toBe(true);
    expect(testimonialChanged(before, { ...before, role: null })).toBe(true);
    expect(testimonialChanged(before, { quote: null, role: null })).toBe(true);
  });
  it("mudar só a nota mantém o depoimento como está", () => {
    expect(testimonialChanged(before, { ...before })).toBe(false);
    expect(testimonialChanged(null, { quote: null, role: null })).toBe(false);
  });
});

describe("reviewOpensOn", () => {
  it("abre no dia seguinte ao show; com show que já passou, está aberta", () => {
    expect(reviewOpensOn({ next: today, last: null })).toEqual(day("2027-01-11"));
    expect(reviewOpensOn({ next: day("2027-01-31"), last: null })).toEqual(day("2027-02-01"));
    expect(reviewOpensOn({ next: day("2027-02-20"), last: day("2027-01-09") })).toBeNull();
    expect(reviewOpensOn({ next: null, last: day("2027-01-09") })).toBeNull();
  });
});

describe("groupHiredBands", () => {
  it("uma linha por banda, com próximo e último show; quem tem show pela frente vem antes", () => {
    const bands = groupHiredBands(
      [
        { bandId: "a", bandName: "A", hiredDate: day("2026-12-01") },
        { bandId: "b", bandName: "B", hiredDate: day("2027-02-20") },
        { bandId: "b", bandName: "B", hiredDate: day("2027-02-01") },
        { bandId: "b", bandName: "B", hiredDate: day("2026-11-01") },
        { bandId: "c", bandName: "C", hiredDate: today },
        { bandId: null, bandName: "Extinta", hiredDate: day("2026-12-20") },
      ],
      today,
    );
    expect(bands.map((b) => b.name)).toEqual(["C", "B", "Extinta", "A"]);
    expect(bands[1]).toEqual({ bandId: "b", name: "B", shows: 3, next: day("2027-02-01"), last: day("2026-11-01") });
    expect(bands[0]).toMatchObject({ next: today, last: null });
  });
});
