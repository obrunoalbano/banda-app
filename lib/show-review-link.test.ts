import { beforeAll, describe, expect, it } from "vitest";
import { parseShowReviewToken, showReviewToken, showReviewUrl } from "./show-review-link";

beforeAll(() => {
  process.env.AUTH_SECRET = "segredo-de-teste";
});

describe("link de avaliação do show", () => {
  it("é estável e volta para o mesmo show", () => {
    const token = showReviewToken("show1");
    expect(showReviewToken("show1")).toBe(token);
    expect(parseShowReviewToken(token)).toBe("show1");
    expect(showReviewUrl("https://app.test", "show1")).toBe(`https://app.test/avaliar/${token}`);
  });
  it("recusa assinatura de outro show, alterada ou ausente", () => {
    const signature = showReviewToken("show1").split(".")[1];
    for (const token of [`show2.${signature}`, `show1.${signature.slice(1)}`, "show1.", "show1", "", `show1.${signature}.x`]) {
      expect(parseShowReviewToken(token)).toBeNull();
    }
  });
});
