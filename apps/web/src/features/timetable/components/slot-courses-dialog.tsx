import { type CatalogCourse, type Department, departmentSchema } from "@risyu/shared";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Chip } from "@/features/courses/components/chip";
import { CourseCard } from "@/features/courses/components/course-card";
import { emptyFilter, filterToParams } from "@/features/courses/filter";
import { dayLabels, departmentLabel, quarterLabel } from "@/features/courses/format";
import {
  loadDepartmentPreference,
  saveDepartmentPreference,
} from "@/features/preferences/departments";
import type { TermTimetables } from "../hooks";
import { conflictsOnAdd, coursesAtSlot, type SlotPosition } from "../model";
import { TimetableAction } from "./timetable-action";

type SlotCoursesDialogProps = {
  slot: SlotPosition | undefined;
  term: string;
  /** 学期の授業データ */
  courses: CatalogCourse[];
  timetables: TermTimetables;
  /** 時間割に入っている授業（重複の判定に使う） */
  placed: CatalogCourse[];
  onClose: () => void;
  onSelectCourse: (course: CatalogCourse) => void;
};

/** 時間割のコマを選んだときに出す「この時間に受講できる授業」の一覧 */
export function SlotCoursesDialog(props: SlotCoursesDialogProps) {
  const { slot, onClose } = props;
  return (
    <Dialog open={slot !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {/* コマが変わったら絞り込みを初期化する */}
        {slot && (
          <SlotCourses key={`${slot.quarter}-${slot.day}-${slot.period}`} {...props} slot={slot} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SlotCourses({
  slot,
  term,
  courses,
  timetables,
  placed,
  onSelectCourse,
  onClose,
}: SlotCoursesDialogProps & { slot: SlotPosition }) {
  // 学科は保存した値で始め、選び直したら保存する（ADR 0011）。再履修クラスは保存しない
  const [departments, setDepartments] = useState<Department[]>(loadDepartmentPreference);
  const changeDepartments = (next: Department[]) => {
    setDepartments(next);
    saveDepartmentPreference(next);
  };
  const [includeRetake, setIncludeRetake] = useState(false);
  // 開いたときに時間割に入っていた授業を先頭に固定する。追加・外すで並びが動かないように、開いている間は変えない
  const [pinnedCodes] = useState(() => new Set(placed.map((c) => c.code)));

  const result = useMemo(
    () =>
      coursesAtSlot(courses, slot, {
        departments,
        includeRetake,
        pinned: (code) => pinnedCodes.has(code),
        conflicts: (course) => conflictsOnAdd(course, placed).length > 0,
      }),
    [courses, slot, departments, includeRetake, pinnedCodes, placed],
  );

  // このコマの授業に出てくる学科だけを選べるようにする
  const departmentOptions = useMemo(() => {
    const all = coursesAtSlot(courses, slot, {
      departments: [],
      includeRetake: true,
      pinned: () => false,
    }).courses;
    const used = new Set(all.flatMap((c) => c.targets.map((t) => t.department)));
    // 保存した学科がこのコマに無くても、外せるように出す
    for (const department of departments) used.add(department);
    return departmentSchema.options.filter((d) => used.has(d));
  }, [courses, slot, departments]);

  const label = `${quarterLabel(slot.quarter)} ${dayLabels[slot.day]}${slot.period}`;
  const searchParams = filterToParams(
    {
      ...emptyFilter,
      quarters: [slot.quarter],
      days: [slot.day],
      periods: [slot.period],
      departments,
      includeRetake,
    },
    new URLSearchParams({ term }),
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-6 text-left">{label} の授業</DialogTitle>
        <DialogDescription className="text-left">
          この時間に受講できる授業 {result.courses.length} 件
        </DialogDescription>
      </DialogHeader>

      <fieldset className="space-y-1.5">
        <legend className="text-xs text-muted-foreground">学科</legend>
        <div className="flex flex-wrap gap-1.5">
          {departmentOptions.map((department) => (
            <Chip
              key={department}
              pressed={departments.includes(department)}
              onPressedChange={(on) =>
                changeDepartments(
                  on ? [...departments, department] : departments.filter((d) => d !== department),
                )
              }
              className="h-7 px-2.5 text-xs"
            >
              {departmentLabel(department)}
            </Chip>
          ))}
          <Chip
            pressed={includeRetake}
            onPressedChange={setIncludeRetake}
            className="h-7 px-2.5 text-xs"
          >
            再履修クラスも
          </Chip>
        </div>
      </fieldset>

      {result.courses.length === 0 ? (
        <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
          この時間に受講できる授業はありません
          {result.hiddenRetakeCount > 0 && `（再履修クラスは ${result.hiddenRetakeCount} 件）`}
        </p>
      ) : (
        <ul className="space-y-2">
          {result.courses.map((course) => (
            <li key={course.code}>
              <CourseCard
                course={course}
                onSelect={onSelectCourse}
                action={
                  <TimetableAction
                    course={course}
                    term={term}
                    timetables={timetables}
                    placed={placed}
                    onDone={onClose}
                  />
                }
              />
            </li>
          ))}
        </ul>
      )}

      {result.hiddenRetakeCount > 0 && !includeRetake && result.courses.length > 0 && (
        <p className="text-xs text-muted-foreground">
          ほかに再履修クラスが {result.hiddenRetakeCount} 件あります
        </p>
      )}

      <Link
        to={`/courses?${searchParams.toString()}`}
        className="block text-center text-sm text-primary underline underline-offset-4"
      >
        授業を探すで詳しく絞り込む
      </Link>
    </>
  );
}
