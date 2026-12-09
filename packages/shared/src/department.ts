import { z } from "zod";

// キャンパス・学部・学科（ADR 0009）。D1 の `departments` はこの定義から作る。
// 学科を廃止・改組しても、在籍している学生がいる間は値を消さない。

export const campusSchema = z.enum(["yokohama", "setagaya"]);

export const facultySchema = z.enum([
  // 世田谷キャンパス
  "science-engineering", // 理工学部
  "architecture-urban-design", // 建築都市デザイン学部
  "computer-science", // 情報工学部
  "urban-life-studies", // 都市生活学部
  "human-life-sciences", // 人間科学部
  // 横浜キャンパス
  "environmental-studies", // 環境学部
  "media-informatics", // メディア情報学部
  "design-data-science", // デザイン・データ科学部
]);

export const departmentSchema = z.enum([
  // 世田谷キャンパス
  "mechanical-engineering", // 機械工学科
  "mechanical-systems-engineering", // 機械システム工学科
  "electrical-electronic-communication", // 電気電子通信工学科
  "medical-engineering", // 医用工学科
  "applied-chemistry", // 応用化学科
  "nuclear-safety-engineering", // 原子力安全工学科
  "natural-sciences", // 自然科学科
  "architecture", // 建築学科
  "urban-engineering", // 都市工学科
  "computer-science", // 情報科学科
  "intelligent-systems", // 知能情報工学科
  "urban-life-studies", // 都市生活学科
  "human-life-sciences", // 人間科学科
  // 横浜キャンパス
  "env-creation", // 環境創生学科
  "env-management-systems", // 環境経営システム学科
  "social-media", // 社会メディア学科
  "information-systems", // 情報システム学科
  "design-data-science", // デザイン・データ科学科
]);

export type Campus = z.infer<typeof campusSchema>;
export type Faculty = z.infer<typeof facultySchema>;
export type Department = z.infer<typeof departmentSchema>;

export type FacultyInfo = {
  name: string;
  campus: Campus;
};

export type DepartmentInfo = {
  name: string;
  faculty: Faculty;
  /** 時間割表の略称（D1 の departments.short_name と合わせる）。未確定の学科は null（ADR 0009） */
  shortName: string | null;
};

export const faculties = {
  "science-engineering": { name: "理工学部", campus: "setagaya" },
  "architecture-urban-design": { name: "建築都市デザイン学部", campus: "setagaya" },
  "computer-science": { name: "情報工学部", campus: "setagaya" },
  "urban-life-studies": { name: "都市生活学部", campus: "setagaya" },
  "human-life-sciences": { name: "人間科学部", campus: "setagaya" },
  "environmental-studies": { name: "環境学部", campus: "yokohama" },
  "media-informatics": { name: "メディア情報学部", campus: "yokohama" },
  "design-data-science": { name: "デザイン・データ科学部", campus: "yokohama" },
} as const satisfies Record<Faculty, FacultyInfo>;

export const departments = {
  "mechanical-engineering": { name: "機械工学科", faculty: "science-engineering", shortName: null },
  "mechanical-systems-engineering": {
    name: "機械システム工学科",
    faculty: "science-engineering",
    shortName: null,
  },
  "electrical-electronic-communication": {
    name: "電気電子通信工学科",
    faculty: "science-engineering",
    shortName: null,
  },
  "medical-engineering": { name: "医用工学科", faculty: "science-engineering", shortName: null },
  "applied-chemistry": { name: "応用化学科", faculty: "science-engineering", shortName: null },
  "nuclear-safety-engineering": {
    name: "原子力安全工学科",
    faculty: "science-engineering",
    shortName: null,
  },
  "natural-sciences": { name: "自然科学科", faculty: "science-engineering", shortName: null },
  architecture: { name: "建築学科", faculty: "architecture-urban-design", shortName: null },
  "urban-engineering": {
    name: "都市工学科",
    faculty: "architecture-urban-design",
    shortName: null,
  },
  "computer-science": { name: "情報科学科", faculty: "computer-science", shortName: null },
  "intelligent-systems": { name: "知能情報工学科", faculty: "computer-science", shortName: null },
  "urban-life-studies": { name: "都市生活学科", faculty: "urban-life-studies", shortName: null },
  "human-life-sciences": { name: "人間科学科", faculty: "human-life-sciences", shortName: null },
  "env-creation": { name: "環境創生学科", faculty: "environmental-studies", shortName: "環創" },
  "env-management-systems": {
    name: "環境経営システム学科",
    faculty: "environmental-studies",
    shortName: "環経",
  },
  "social-media": { name: "社会メディア学科", faculty: "media-informatics", shortName: "社メ" },
  "information-systems": {
    name: "情報システム学科",
    faculty: "media-informatics",
    shortName: "情シ",
  },
  "design-data-science": {
    name: "デザイン・データ科学科",
    faculty: "design-data-science",
    shortName: "デ科",
  },
} as const satisfies Record<Department, DepartmentInfo>;

/** 学科のキャンパス（学部から決まる） */
export function campusOfDepartment(department: Department): Campus {
  return faculties[departments[department].faculty].campus;
}
