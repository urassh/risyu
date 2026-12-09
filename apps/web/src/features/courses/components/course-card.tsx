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
    // カード全体を1つのボタンとしてハイライトする。詳細を開くボタンの ::after をカード全体に広げ、
    // 操作（時間割に追加など）はその上に重ねる
    <div className="relative rounded-lg border bg-card transition-colors has-[[data-card-main]:focus-visible]:ring-[3px] has-[[data-card-main]:focus-visible]:ring-ring/50 has-[[data-card-main]:hover]:bg-accent">
      <button
        type="button"
        data-card-main
        onClick={() => onSelect(course)}
        className="w-full p-3 text-left outline-none after:absolute after:inset-0 after:rounded-lg"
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
      {action && (
        <div className="pointer-events-none relative px-3 pb-3 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          {action}
        </div>
      )}
    </div>
  );
}
