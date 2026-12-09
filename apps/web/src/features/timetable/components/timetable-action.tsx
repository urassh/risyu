import type { CatalogCourse } from "@risyu/shared";
import { CheckIcon, PlusIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dayLabels, quarterLabel } from "@/features/courses/format";
import type { TermTimetables } from "../hooks";
import { type Conflict, conflictsOnAdd } from "../model";

type TimetableActionProps = {
  course: CatalogCourse;
  term: string;
  timetables: TermTimetables;
  /** 時間割に入っている授業（重複の判定に使う） */
  placed: CatalogCourse[];
  /** 追加・外すの後に呼ぶ（モーダルを閉じるなど） */
  onDone?: () => void;
};

export function conflictText(conflict: Conflict, course: CatalogCourse): string {
  const others = conflict.courses.filter((c) => c.code !== course.code).map((c) => c.name);
  return `${quarterLabel(conflict.quarter)} ${dayLabels[conflict.day]}${conflict.period} で ${others.join("・")}`;
}

/** 「時間割に追加」「追加済み（外す）」と、重なるコマの警告 */
export function TimetableAction({
  course,
  term,
  timetables,
  placed,
  onDone,
}: TimetableActionProps) {
  const added = timetables.has(course.code);
  const conflicts = conflictsOnAdd(course, placed);

  return (
    <div className="space-y-1.5">
      {conflicts.length > 0 && (
        <p className="flex gap-1.5 text-xs text-destructive">
          <TriangleAlertIcon className="mt-px size-3.5 shrink-0" />
          <span>
            {conflicts.map((c) => conflictText(c, course)).join("、")}
            {added ? " と重なっています" : " と重なります"}
          </span>
        </p>
      )}
      {added ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            timetables.remove({ term, code: course.code });
            onDone?.();
          }}
          aria-label={`${course.name} を時間割から外す`}
        >
          <CheckIcon />
          追加済み（外す）
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            timetables.add(course);
            onDone?.();
          }}
          aria-label={`${course.name} を時間割に追加`}
        >
          <PlusIcon />
          時間割に追加
        </Button>
      )}
    </div>
  );
}
