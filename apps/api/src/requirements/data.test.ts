import { checkRequirements, requirementsSchema } from "@risyu/shared";
import { describe, expect, it } from "vitest";
import { requirementFiles } from "./data";

// data/import/requirements/** の全ファイルを検証する（ADR 0018。取り込みのワークフローができるまでの CI）

declare global {
  interface ImportMeta {
    glob(pattern: string, options: { eager: true; import: "default" }): Record<string, unknown>;
  }
}

const ROOT = "../../../../data/import/requirements/";
const onDisk = Object.fromEntries(
  Object.entries(
    import.meta.glob("../../../../data/import/requirements/**/*.json", {
      eager: true,
      import: "default",
    }),
  ).map(([path, data]) => [path.slice(ROOT.length), data]),
);

describe("data/import/requirements", () => {
  it("bundles every file on disk", () => {
    expect(Object.keys(onDisk).length).toBeGreaterThan(0);
    expect(Object.keys(requirementFiles).sort()).toEqual(Object.keys(onDisk).sort());
  });

  describe.each(Object.entries(onDisk))("%s", (path, data) => {
    it("matches the schema", () => {
      const result = requirementsSchema.safeParse(data);
      expect(result.error?.issues ?? []).toEqual([]);
    });

    it("passes the consistency checks", () => {
      expect(checkRequirements(requirementsSchema.parse(data))).toEqual([]);
    });

    it("matches its path", () => {
      const parsed = requirementsSchema.parse(data);
      expect(path).toBe(`${parsed.department}/${parsed.entryYear}.json`);
    });
  });
});

describe("social-media/2026.json", () => {
  const data = requirementsSchema.parse(requirementFiles["social-media/2026.json"]);
  const names = (filter: (c: (typeof data.courses)[number]) => boolean) =>
    data.courses.filter(filter).map((c) => c.name);

  it("has the required courses of 専門基礎科目 (15 credits) and 専門科目 (10 credits)", () => {
    expect(names((c) => c.category === "specialized-basic" && c.type === "required")).toEqual([
      "情報と社会",
      "情報リテラシー演習",
      "統計学基礎",
      "現代社会とメディア",
      "社会調査",
      "デザインシンキング",
      "SD PBL(1)",
      "SD PBL(2)",
      "SD PBL(3)",
    ]);
    expect(names((c) => c.category === "specialized" && c.type === "required")).toEqual([
      "事例研究(1)",
      "事例研究(2)",
      "卒業研究(1)",
      "卒業研究(2)",
    ]);
  });

  it("has the elective-required groups △1 (7 courses) and △2 (13 courses)", () => {
    expect(names((c) => c.group === "sm-1")).toHaveLength(7);
    expect(names((c) => c.group === "sm-2")).toHaveLength(13);
    expect(names((c) => c.group === "physical-education")).toHaveLength(4);
  });

  it("tags the MS and DS courses", () => {
    expect(names((c) => c.tags?.includes("MS") ?? false)).toEqual(["統計学基礎", "応用統計"]);
    expect(names((c) => c.tags?.includes("DS") ?? false)).toEqual([
      "データサイエンスリテラシー(1)",
      "データサイエンスリテラシー(2)",
    ]);
  });
});
