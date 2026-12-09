import type { CatalogCourse } from "@risyu/shared";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { formatRooms, formatSchedule, formatTargets } from "../format";

type CourseCardProps = {
  course: CatalogCourse;
  onSelect: (course: CatalogCourse) => void;
  /** カードの下に出す操作（時間割への追加など） */
  action?: ReactNode;
};

export function CourseCard({ course, onSelect, action }: CourseCardProps) {
  const rooms = formatRooms(course.slots);
  return (
    <div className="rounded-lg border bg-card">
      <button
        type="button"
        onClick={() => onSelect(course)}
        className="w-full rounded-lg p-3 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium break-words">{course.name}</span>
          {course.isRetake && <Badge variant="destructive">再履修</Badge>}
          {course.classLabel && <Badge variant="secondary">{course.classLabel}</Badge>}
        </div>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
          <dt className="sr-only">曜限</dt>
          <dd className="col-span-2 font-medium text-foreground">
            {formatSchedule(course.slots)}
            {rooms && <span className="ml-2 font-normal text-muted-foreground">{rooms}</span>}
          </dd>
          {course.instructors.length > 0 && (
            <>
              <dt>担当</dt>
              <dd className="break-words">{course.instructors.join("、")}</dd>
            </>
          )}
          {course.targets.length > 0 && (
            <>
              <dt>対象</dt>
              <dd className="break-words">{formatTargets(course.targets)}</dd>
            </>
          )}
        </dl>
      </button>
      {action && <div className="px-3 pb-3">{action}</div>}
    </div>
  );
}
