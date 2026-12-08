import type { CourseRow, CourseRows } from "./assemble";

function course(id: number, code: string, overrides: Partial<CourseRow> = {}): CourseRow {
  return {
    id,
    code,
    name: `授業${id}`,
    isRetake: false,
    classLabel: null,
    campus: "yokohama",
    subjectId: id,
    credits: null,
    category: null,
    note: null,
    removedAt: null,
    ...overrides,
  };
}

export const sampleRows: CourseRows = {
  courses: [
    course(2, "ybz051102", { removedAt: "2026-12-20T00:00:00+09:00" }),
    course(1, "ybz051101", { name: "Academic English(2)", isRetake: true }),
  ],
  slots: [
    { courseId: 1, quarter: "Q4", day: "mon", period: 1, room: "32B" },
    { courseId: 1, quarter: "Q3", day: "tue", period: 2, room: null },
    { courseId: 1, quarter: "Q3", day: "mon", period: 3, room: "32B" },
    { courseId: 1, quarter: "Q3", day: "mon", period: 1, room: "32B" },
    { courseId: 1, quarter: "Q3", day: "sat", period: 1, room: null },
  ],
  instructors: [
    { courseId: 1, position: 2, name: "教員B" },
    { courseId: 1, position: 1, name: "教員A" },
  ],
  targets: [
    { courseId: 1, departmentCode: "env-management-systems", year: 4, eligibilityNote: null },
    { courseId: 1, departmentCode: "env-creation", year: 4, eligibilityNote: "対象[19-15]" },
    { courseId: 1, departmentCode: "env-creation", year: 3, eligibilityNote: null },
  ],
};
