import { catalogVersion } from "@risyu/shared";
import { and, asc, desc, eq, max } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  courseImports,
  courseInstructors,
  courseSlots,
  courses,
  courseTargets,
  subjects,
  terms,
} from "../db/schema";
import type { CourseRows } from "./assemble";

export type TermWithVersion = {
  id: string;
  year: number;
  semester: "spring" | "fall";
  version: string;
};

/** 授業データの取得。ルートのテストでは差し替える */
export type CourseRepository = {
  /** 取り込みがある学期の一覧（新しい順） */
  listTerms(): Promise<TermWithVersion[]>;
  /** 学期の最新の取り込みの版。学期がない・取り込みがなければ null */
  latestVersion(term: string): Promise<string | null>;
  /** 学期の授業・コマ・担当者・対象をまとめて取得する */
  loadCourseRows(term: string): Promise<CourseRows>;
};

export function createD1CourseRepository(d1: D1Database): CourseRepository {
  const db = drizzle(d1);

  return {
    async listTerms() {
      const latest = db
        .select({ termId: courseImports.termId, id: max(courseImports.id).as("latest_id") })
        .from(courseImports)
        .groupBy(courseImports.termId)
        .as("latest");
      const rows = await db
        .select({
          id: terms.id,
          year: terms.year,
          semester: terms.semester,
          importId: courseImports.id,
          sha256: courseImports.sha256,
        })
        .from(terms)
        .innerJoin(latest, eq(latest.termId, terms.id))
        .innerJoin(courseImports, eq(courseImports.id, latest.id))
        // 同じ年度では後期（fall）が新しい
        .orderBy(desc(terms.year), asc(terms.semester));
      return rows.map(({ importId, sha256, ...term }) => ({
        ...term,
        version: catalogVersion(importId, sha256),
      }));
    },

    async latestVersion(term) {
      const row = await db
        .select({ id: courseImports.id, sha256: courseImports.sha256 })
        .from(courseImports)
        .where(eq(courseImports.termId, term))
        .orderBy(desc(courseImports.id))
        .limit(1)
        .get();
      return row ? catalogVersion(row.id, row.sha256) : null;
    },

    async loadCourseRows(term) {
      const inTerm = eq(courses.termId, term);
      const [courseRows, slots, instructors, targets] = await db.batch([
        db
          .select({
            id: courses.id,
            code: courses.code,
            name: courses.name,
            isRetake: courses.isRetake,
            classLabel: courses.classLabel,
            campus: courses.campus,
            subjectId: courses.subjectId,
            credits: subjects.credits,
            category: subjects.category,
            note: courses.note,
            removedAt: courses.removedAt,
          })
          .from(courses)
          .innerJoin(subjects, eq(subjects.id, courses.subjectId))
          .where(inTerm),
        db
          .select({
            courseId: courseSlots.courseId,
            quarter: courseSlots.quarter,
            day: courseSlots.day,
            period: courseSlots.period,
            room: courseSlots.room,
          })
          .from(courseSlots)
          .innerJoin(courses, and(eq(courses.id, courseSlots.courseId), inTerm)),
        db
          .select({
            courseId: courseInstructors.courseId,
            position: courseInstructors.position,
            name: courseInstructors.name,
          })
          .from(courseInstructors)
          .innerJoin(courses, and(eq(courses.id, courseInstructors.courseId), inTerm)),
        db
          .select({
            courseId: courseTargets.courseId,
            departmentCode: courseTargets.departmentCode,
            year: courseTargets.year,
            eligibilityNote: courseTargets.eligibilityNote,
          })
          .from(courseTargets)
          .innerJoin(courses, and(eq(courses.id, courseTargets.courseId), inTerm)),
      ]);
      return { courses: courseRows, slots, instructors, targets };
    },
  };
}
