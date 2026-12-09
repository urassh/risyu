import type { CatalogCourse } from "@risyu/shared";
import { CourseCard } from "./course-card";

type CourseListProps = {
  courses: CatalogCourse[];
  onSelect: (course: CatalogCourse) => void;
};

export function CourseList({ courses, onSelect }: CourseListProps) {
  return (
    <ul className="space-y-2">
      {courses.map((course) => (
        <li key={course.code}>
          <CourseCard course={course} onSelect={onSelect} />
        </li>
      ))}
    </ul>
  );
}
