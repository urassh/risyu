import { describe, expect, it } from "vitest";
import { PAGE_SIZE, pageCount, pageItems, pageSlice, parsePage } from "./pagination";

describe("pageCount", () => {
  it("rounds up and is at least 1", () => {
    expect(PAGE_SIZE).toBe(30);
    expect(pageCount(0)).toBe(1);
    expect(pageCount(30)).toBe(1);
    expect(pageCount(31)).toBe(2);
    expect(pageCount(287)).toBe(10);
  });
});

describe("parsePage", () => {
  it("parses valid pages and clamps the rest", () => {
    expect(parsePage(null, 287)).toBe(1);
    expect(parsePage("3", 287)).toBe(3);
    expect(parsePage("99", 287)).toBe(10);
    expect(parsePage("0", 287)).toBe(1);
    expect(parsePage("-2", 287)).toBe(1);
    expect(parsePage("1.5", 287)).toBe(1);
    expect(parsePage("abc", 287)).toBe(1);
    expect(parsePage("2", 0)).toBe(1);
  });
});

describe("pageSlice", () => {
  it("returns the items of the page", () => {
    const items = Array.from({ length: 65 }, (_, i) => i);
    expect(pageSlice(items, 1)).toEqual(items.slice(0, 30));
    expect(pageSlice(items, 2)[0]).toBe(30);
    expect(pageSlice(items, 3)).toEqual([60, 61, 62, 63, 64]);
  });
});

describe("pageItems", () => {
  it("lists every page when there are few", () => {
    expect(pageItems(1, 1)).toEqual([1]);
    expect(pageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("elides pages around the current one", () => {
    expect(pageItems(1, 10)).toEqual([1, 2, 3, 4, 5, "ellipsis", 10]);
    expect(pageItems(4, 10)).toEqual([1, 2, 3, 4, 5, "ellipsis", 10]);
    expect(pageItems(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
    expect(pageItems(7, 10)).toEqual([1, "ellipsis", 6, 7, 8, 9, 10]);
    expect(pageItems(10, 10)).toEqual([1, "ellipsis", 6, 7, 8, 9, 10]);
  });

  it("always has at most 7 items", () => {
    for (let current = 1; current <= 50; current++) {
      expect(pageItems(current, 50).length).toBeLessThanOrEqual(7);
    }
  });
});
