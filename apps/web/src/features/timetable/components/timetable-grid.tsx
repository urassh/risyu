import type { CatalogCourse, CourseColor, CreditCourseMark, Day, Quarter } from "@risyu/shared";
import { PlusIcon, TriangleAlertIcon } from "lucide-react";
import { dayLabels, periodTimes, roomLabel } from "@/features/courses/format";
import { markSymbols } from "@/features/requirements/credits";
import { cn } from "@/lib/utils";
import { paletteColor } from "../colors";
import { type SlotKey, type SlotPosition, slotKey } from "../model";

type TimetableGridProps = {
  quarter: Quarter;
  courses: CatalogCourse[];
  periods: number;
  /** 表に出す曜日（ふだんは月〜金。土曜日は必要なときだけ） */
  days: Day[];
  /** 重複しているコマ */
  conflicts: Set<SlotKey>;
  /** 授業の背景色（ADR 0017）。undefined なら既定の色 */
  colorOf: (code: string) => CourseColor | undefined;
  /** 必修（○）・選択必修（△）の印（ログイン中、卒業要件データがあるときだけ。ADR 0018） */
  markOf?: (code: string) => CreditCourseMark | undefined;
  onSelect: (course: CatalogCourse) => void;
  /** 空いているコマを選んだとき。その時間の授業の一覧を出す */
  onSelectSlot: (slot: SlotPosition) => void;
};

type CellEntry = { course: CatalogCourse; room: string | null };

/** 英字だけの科目名か（ハイフネーションを英語の規則で行うため lang="en" にする） */
function isLatinOnly(name: string): boolean {
  return /^[\x20-\x7E]+$/.test(name);
}

/** 1つの Q の時間割（曜日 × 時限） */
export function TimetableGrid({
  quarter,
  courses,
  periods,
  days,
  conflicts,
  colorOf,
  markOf,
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

  return (
    // スマートフォンでも横にスクロールさせず、画面の幅に全曜日を収める。
    // 列が細いぶんコマを縦に高くし、科目名を折り返して見せる
    <div>
      <table className="w-full table-fixed border-separate border-spacing-0.5 text-xs">
        <caption className="sr-only">{quarter.slice(1)}Q の時間割</caption>
        <thead>
          <tr>
            <th scope="col" className="w-9 sm:w-10">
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
              <th scope="row" className="h-24 p-0 font-medium text-muted-foreground sm:h-16">
                {/* 開始時刻・時限・終了時刻を縦に並べる */}
                <div className="flex h-full min-h-22 flex-col sm:min-h-14 items-center justify-between py-0.5">
                  <span className="text-[9px] leading-none font-light tabular-nums opacity-60 sm:text-[10px]">
                    {periodTimes[period]?.start}
                  </span>
                  <span className="text-base leading-none font-semibold text-foreground">
                    {period}
                  </span>
                  <span className="text-[9px] leading-none font-light tabular-nums opacity-60 sm:text-[10px]">
                    {periodTimes[period]?.end}
                  </span>
                </div>
                {periodTimes[period] && (
                  <span className="sr-only">
                    {`${periodTimes[period].start}〜${periodTimes[period].end}`}
                  </span>
                )}
              </th>
              {days.map((day) => {
                const key = slotKey({ quarter, day, period });
                const entries = cells.get(key) ?? [];
                const conflict = conflicts.has(key);
                return (
                  <td
                    key={day}
                    className={cn(
                      "h-24 rounded-md border p-0.5 align-top sm:h-16",
                      entries.length === 0 && "border-dashed bg-muted/30",
                      conflict && "border-destructive bg-destructive/10",
                    )}
                  >
                    <div className="flex h-full min-h-22 min-w-0 flex-col gap-0.5 sm:min-h-14">
                      {conflict && (
                        <span className="flex items-center gap-0.5 text-[10px] leading-tight font-medium text-destructive">
                          <TriangleAlertIcon className="size-3 shrink-0" />
                          重複
                        </span>
                      )}
                      {entries.map(({ course, room }) => {
                        const color = paletteColor(colorOf(course.code));
                        const mark = markOf?.(course.code);
                        return (
                          <button
                            key={course.code}
                            type="button"
                            onClick={() => onSelect(course)}
                            style={color && { backgroundColor: color.value }}
                            className={cn(
                              "flex min-w-0 flex-1 flex-col items-center justify-center rounded-sm px-0.5 py-1 text-center outline-none sm:items-start sm:justify-start sm:px-1.5 sm:text-left focus-visible:ring-2 focus-visible:ring-ring/50",
                              // 色を選んだ授業は、背景が淡い色なので文字を濃い色に固定する
                              color
                                ? "text-neutral-900 hover:brightness-95"
                                : "bg-primary/10 hover:bg-primary/20",
                            )}
                          >
                            {/* 単語の途中では折り返さない。1語がコマに収まらないときだけ分ける（英語はハイフン付き） */}
                            <span
                              lang={isLatinOnly(course.name) ? "en" : undefined}
                              className="line-clamp-4 w-full text-[11px] leading-tight font-medium break-words sm:line-clamp-3 hyphens-auto [hyphenate-limit-chars:4_2_2]"
                            >
                              {mark && (
                                <>
                                  <span aria-hidden className="mr-0.5">
                                    {markSymbols[mark].symbol}
                                  </span>
                                  <span className="sr-only">{markSymbols[mark].label} </span>
                                </>
                              )}
                              {course.name}
                            </span>
                            {room && (
                              <span
                                className={cn(
                                  "mt-auto block w-full truncate pt-0.5 text-[10px] leading-tight",
                                  color ? "text-neutral-900/70" : "text-muted-foreground",
                                )}
                              >
                                {roomLabel(room)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {/* 空いているコマだけ、その時間の授業を探せる。授業が入っているコマは授業を選ぶと詳細 */}
                      {entries.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onSelectSlot({ quarter, day, period })}
                          aria-label={`${quarter.slice(1)}Q ${dayLabels[day]}${period} の授業を探す`}
                          className="group flex min-h-5 flex-1 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                          <PlusIcon className="size-3.5 opacity-40 group-hover:opacity-100" />
                        </button>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
