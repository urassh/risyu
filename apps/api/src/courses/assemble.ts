import {
  type CatalogCourse,
  type CourseCatalog,
  type Day,
  type Department,
  daySchema,
  departmentSchema,
  type Quarter,
} from "@risyu/shared";

// D1 の行 → 配信用の形式（courseCatalogSchema）。D1 に依存しない純粋な関数にする。

export type CourseRow = {
  id: number;
  code: string;
  name: string;
  isRetake: boolean;
  classLabel: string | null;
  campus: "yokohama" | "setagaya";
  subjectId: number;
  credits: number | null;
  category: string | null;
  note: string | null;
  removedAt: string | null;
};

export type SlotRow = {
  courseId: number;
  quarter: Quarter;
  day: Day;
  period: number;
  room: string | null;
};

export type InstructorRow = {
  courseId: number;
  position: number;
  name: string;
};

export type TargetRow = {
  courseId: number;
  departmentCode: string;
  year: number;
  eligibilityNote: string | null;
};

export type CourseRows = {
  courses: CourseRow[];
  slots: SlotRow[];
  instructors: InstructorRow[];
  targets: TargetRow[];
};

const dayOrder = new Map(daySchema.options.map((day, index) => [day, index]));

function compareString(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function groupBy<T extends { courseId: number }>(rows: T[]): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const row of rows) {
    const list = map.get(row.courseId);
    if (list) list.push(row);
    else map.set(row.courseId, [row]);
  }
  return map;
}

export function assembleCatalog(term: string, version: string, rows: CourseRows): CourseCatalog {
  const slotsByCourse = groupBy(rows.slots);
  const instructorsByCourse = groupBy(rows.instructors);
  const targetsByCourse = groupBy(rows.targets);

  const courses = [...rows.courses]
    .sort((a, b) => compareString(a.code, b.code))
    .map((course): CatalogCourse => {
      const slots = [...(slotsByCourse.get(course.id) ?? [])]
        .sort(
          (a, b) =>
            compareString(a.quarter, b.quarter) ||
            (dayOrder.get(a.day) ?? 0) - (dayOrder.get(b.day) ?? 0) ||
            a.period - b.period,
        )
        .map(({ quarter, day, period, room }) => ({ quarter, day, period, room }));

      const instructors = [...(instructorsByCourse.get(course.id) ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((row) => row.name);

      const targets = [...(targetsByCourse.get(course.id) ?? [])]
        .sort((a, b) => compareString(a.departmentCode, b.departmentCode) || a.year - b.year)
        .map((row) => ({
          // departments.code は departmentSchema から作っている（ADR 0009）
          department: departmentSchema.parse(row.departmentCode) satisfies Department,
          year: row.year,
          eligibilityNote: row.eligibilityNote,
        }));

      return {
        code: course.code,
        name: course.name,
        isRetake: course.isRetake,
        classLabel: course.classLabel,
        campus: course.campus,
        subjectId: course.subjectId,
        credits: course.credits,
        category: course.category,
        instructors,
        slots,
        targets,
        note: course.note,
        removedAt: course.removedAt,
      };
    });

  return { schemaVersion: 1, term, version, courses };
}
