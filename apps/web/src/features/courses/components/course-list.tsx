import type { CatalogCourse } from "@risyu/shared";
import type { ReactNode } from "react";
import { CourseCard } from "./course-card";

type CourseListProps = {
  courses: CatalogCourse[];
  onSelect: (course: CatalogCourse) => void;
  renderAction?: (course: CatalogCourse) => ReactNode;
};

export function CourseList({ courses, onSelect, renderAction }: CourseListProps) {
  return (
    <ul className="space-y-2">
      {courses.map((course) => (
        <li key={course.code}>
          <CourseCard course={course} onSelect={onSelect} action={renderAction?.(course)} />
        </li>
      ))}
    </ul>
  );
}
