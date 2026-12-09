import type { CatalogCourse } from "@risyu/shared";

export function makeCourse(overrides: Partial<CatalogCourse> = {}): CatalogCourse {
  return {
    code: "ybz000001",
    name: "サンプル授業",
    isRetake: false,
    classLabel: null,
    campus: "yokohama",
    subjectId: 1,
    credits: null,
    category: null,
    instructors: [],
    slots: [],
    targets: [],
    note: null,
    removedAt: null,
    ...overrides,
  };
}

export const academicEnglish = makeCourse({
  code: "ybz051101",
  name: "Academic English(2)",
  isRetake: true,
  instructors: ["中條 純子"],
  slots: [
    { quarter: "Q3", day: "mon", period: 1, room: "32B" },
    { quarter: "Q4", day: "mon", period: 1, room: "32B" },
  ],
  targets: [
    {
      department: "env-creation",
      year: 4,
      eligibilityNote: "対象[19-15]/18-15:アカデミック・イングリッシュ・セミナー",
    },
  ],
});

export const envPlanning = makeCourse({
  code: "ybz100001",
  name: "環境都市計画学",
  instructors: ["山田 太郎"],
  slots: [
    { quarter: "Q3", day: "mon", period: 3, room: "21A" },
    { quarter: "Q3", day: "mon", period: 4, room: "21A" },
  ],
  targets: [
    { department: "env-creation", year: 1, eligibilityNote: null },
    { department: "env-management-systems", year: 2, eligibilityNote: null },
  ],
});

export const dataScience = makeCourse({
  code: "ybz200001",
  name: "データサイエンスリテラシー(2)",
  instructors: ["佐藤 花子", "鈴木 一郎"],
  slots: [{ quarter: "Q4", day: "tue", period: 2, room: null }],
  targets: [{ department: "design-data-science", year: 1, eligibilityNote: null }],
});

export const removedCourse = makeCourse({
  code: "ybz999999",
  name: "環境の消えた授業",
  removedAt: "2026-12-20T00:00:00+09:00",
  slots: [{ quarter: "Q3", day: "mon", period: 1, room: null }],
  targets: [{ department: "env-creation", year: 1, eligibilityNote: null }],
});

export const sampleCourses = [academicEnglish, envPlanning, dataScience, removedCourse];
