import { type CatalogCourse, daySchema, type Quarter } from "@risyu/shared";
import { PlusIcon, TriangleAlertIcon } from "lucide-react";
import { dayLabels, roomLabel } from "@/features/courses/format";
import { cn } from "@/lib/utils";
import { type SlotKey, type SlotPosition, slotKey } from "../model";

type TimetableGridProps = {
  quarter: Quarter;
  courses: CatalogCourse[];
  periods: number;
  /** 重複しているコマ */
  conflicts: Set<SlotKey>;
  onSelect: (course: CatalogCourse) => void;
  /** コマ（空いているところ・＋）を選んだとき。その時間の授業の一覧を出す */
  onSelectSlot: (slot: SlotPosition) => void;
};

type CellEntry = { course: CatalogCourse; room: string | null };

/** 1つの Q の時間割（月〜土 × 時限） */
export function TimetableGrid({
  quarter,
  courses,
  periods,
  conflicts,
  onSelect,
  onSelectSlot,
}: TimetableGridProps) {
  const cells = new Map<SlotKey, CellEntry[]>();
  for (const course of courses) {
    for (const slot of course.slots) {
      if (slot.quarter !== quarter) continue;
      const key = slotKey(slot);
      const list = cells.get(key) ?? [];
      if (!list.some((entry) => entry.course.code === course.code)) {
        list.push({ course, room: slot.room });
      }
      cells.set(key, list);
    }
  }

  const days = daySchema.options;
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-xs">
      <caption className="sr-only">{quarter.slice(1)}Q の時間割</caption>
      <thead>
        <tr>
          <th scope="col" className="w-5">
            <span className="sr-only">時限</span>
          </th>
          {days.map((day) => (
            <th key={day} scope="col" className="py-1 font-medium text-muted-foreground">
              {dayLabels[day]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: periods }, (_, i) => i + 1).map((period) => (
          <tr key={period}>
            <th scope="row" className="font-medium text-muted-foreground">
              {period}
            </th>
            {days.map((day) => {
              const key = slotKey({ quarter, day, period });
              const entries = cells.get(key) ?? [];
              const conflict = conflicts.has(key);
              return (
                <td
                  key={day}
                  className={cn(
                    "h-16 rounded-md border p-0.5 align-top",
                    entries.length === 0 && "border-dashed bg-muted/30",
                    conflict && "border-destructive bg-destructive/10",
                  )}
                >
                  <div className="flex h-full min-h-14 min-w-0 flex-col gap-0.5">
                    {conflict && (
                      <span className="flex items-center gap-0.5 text-[10px] leading-tight font-medium text-destructive">
                        <TriangleAlertIcon className="size-3 shrink-0" />
                        重複
                      </span>
                    )}
                    {entries.map(({ course, room }) => (
                      <button
                        key={course.code}
                        type="button"
                        onClick={() => onSelect(course)}
                        className="min-w-0 rounded-sm bg-primary/10 px-1 py-0.5 text-left outline-none hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <span className="line-clamp-3 text-[11px] leading-tight font-medium break-all">
                          {course.name}
                        </span>
                        {room && (
                          <span className="block truncate text-[10px] leading-tight text-muted-foreground">
                            {roomLabel(room)}
                          </span>
                        )}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onSelectSlot({ quarter, day, period })}
                      aria-label={`${quarter.slice(1)}Q ${dayLabels[day]}${period} の授業を探す`}
                      className={cn(
                        "group flex min-h-5 flex-1 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
                      )}
                    >
                      <PlusIcon
                        className={cn(
                          "size-3.5",
                          entries.length === 0 && "opacity-40 group-hover:opacity-100",
                        )}
                      />
                    </button>
                  </div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
