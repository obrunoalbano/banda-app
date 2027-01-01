import { describe, expect, it } from "vitest";
import { bandTypesText, sortBandTypes } from "./band-type";

describe("sortBandTypes", () => {
  it("tira repetidos e usa sempre a mesma ordem", () => {
    expect(sortBandTypes(["AUTORAL", "INSTRUMENTAL", "AUTORAL"])).toEqual(["INSTRUMENTAL", "AUTORAL"]);
    expect(sortBandTypes([])).toEqual([]);
  });
});

describe("bandTypesText", () => {
  it("escreve um, dois ou três tipos", () => {
    expect(bandTypesText(["COVER"])).toBe("Banda cover");
    expect(bandTypesText(["AUTORAL", "INSTRUMENTAL"])).toBe("Banda instrumental e autoral");
    expect(bandTypesText(["AUTORAL", "COVER", "INSTRUMENTAL"])).toBe("Banda instrumental, cover e autoral");
  });
  it("sem tipo não escreve nada", () => {
    expect(bandTypesText([])).toBeNull();
  });
});
