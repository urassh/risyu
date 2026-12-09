import type { CatalogCourse } from "@risyu/shared";
import { useEffect, useRef, useState } from "react";
import { CourseCard } from "./course-card";

const PAGE_SIZE = 50;

type CourseListProps = {
  courses: CatalogCourse[];
  onSelect: (course: CatalogCourse) => void;
};

/** 件数が多くても重くならないように、スクロールに合わせて少しずつ描画する */
export function CourseList({ courses, onSelect }: CourseListProps) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLLIElement>(null);

  // 結果が変わったら先頭から描画し直す
  // biome-ignore lint/correctness/useExhaustiveDependencies: courses が変わったときだけリセットする
  useEffect(() => setLimit(PAGE_SIZE), [courses]);

  useEffect(() => {
    const element = sentinel.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setLimit((n) => n + PAGE_SIZE);
      },
      { rootMargin: "600px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  });

  return (
    <ul className="space-y-2">
      {courses.slice(0, limit).map((course) => (
        <li key={course.code}>
          <CourseCard course={course} onSelect={onSelect} />
        </li>
      ))}
      {limit < courses.length && <li ref={sentinel} aria-hidden className="h-8" />}
    </ul>
  );
}
