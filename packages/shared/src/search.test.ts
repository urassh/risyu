import { describe, expect, it } from "vitest";
import { normalizeForSearch } from "./search";

describe("normalizeForSearch", () => {
  it("converts half-width katakana and katakana to hiragana", () => {
    expect(normalizeForSearch("ｱｶﾃﾞﾐｯｸ")).toBe(normalizeForSearch("アカデミック"));
    expect(normalizeForSearch("アカデミック")).toBe("あかでみっく");
    expect(normalizeForSearch("ヴァ")).toBe("ゔぁ");
  });

  it("lowercases and removes spaces", () => {
    expect(normalizeForSearch("Academic English(2)")).toBe("academicenglish(2)");
    expect(normalizeForSearch("academic english")).toBe("academicenglish");
    expect(normalizeForSearch("中條　純子")).toBe("中條純子");
  });

  it("applies NFKC to full-width alphanumerics", () => {
    expect(normalizeForSearch("ＹＢＺ０５１")).toBe("ybz051");
    expect(normalizeForSearch("（２）")).toBe("(2)");
  });

  it("matches a query as a substring of the target", () => {
    expect(normalizeForSearch("Academic English(2)")).toContain(
      normalizeForSearch("academic english"),
    );
  });

  it("keeps long vowel marks and kanji", () => {
    expect(normalizeForSearch("データサイエンス")).toBe("でーたさいえんす");
    expect(normalizeForSearch("環境")).toBe("環境");
  });
});
