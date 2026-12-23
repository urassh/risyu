import { type CatalogCourse, type Quarter, withSaturday } from "@risyu/shared";
import { EyeOffIcon, PlusIcon, TriangleAlertIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { CourseDetailDialog } from "@/features/courses/components/course-detail-dialog";
import { OfflineNotice, resolveTerm, TermSelect } from "@/features/courses/components/term-select";
import { quartersOfTerm } from "@/features/courses/filter";
import { dayLabels, quarterLabel } from "@/features/courses/format";
import { useCatalog, useTerms } from "@/features/courses/hooks";
import { loadTimetableView, saveTimetableView } from "@/features/preferences/timetable-view";
import { TimetableCreditsPanel } from "@/features/requirements/components/timetable-credits-panel";
import { creditMarks, useTimetableCredits } from "@/features/requirements/credits";
import { CourseColorPicker } from "@/features/timetable/components/course-color-picker";
import { SlotCoursesDialog } from "@/features/timetable/components/slot-courses-dialog";
import { TimetableAction } from "@/features/timetable/components/timetable-action";
import { TimetableGrid } from "@/features/timetable/components/timetable-grid";
import { useTermTimetables } from "@/features/timetable/hooks";
import {
  findConflicts,
  hasSaturday,
  maxPeriod,
  parseSlotKey,
  resolveTimetable,
  type SlotPosition,
  slotKey,
  toCatalogQuarter,
  totalCredits,
  visibleDays,
} from "@/features/timetable/model";
import { cn } from "@/lib/utils";

const EMPTY: CatalogCourse[] = [];

export function TimetablePage() {
  const [params, setParams] = useSearchParams();
  const terms = useTerms();
  const term = resolveTerm(params.get("term"), terms.data);
  const catalog = useCatalog(term);
  const courses = catalog.data?.term === term ? (catalog.data?.courses ?? EMPTY) : EMPTY;
  const byCode = useMemo(() => new Map(courses.map((c) => [c.code, c])), [courses]);
  const periods = useMemo(() => maxPeriod(courses), [courses]);

  const timetables = useTermTimetables(term);
  const resolved = useMemo(
    () => timetables.timetables.map((t) => resolveTimetable(t, byCode)),
    [timetables.timetables, byCode],
  );
  // 学期の時間割に入っている授業（重複の判定に使う）
  const placed = useMemo(() => {
    const map = new Map<string, CatalogCourse>();
    for (const r of resolved) for (const c of r.courses) map.set(c.code, c);
    return [...map.values()];
  }, [resolved]);
  // 開講されなくなった授業（Q をまたいで1件にまとめる）
  const discontinued = useMemo(() => {
    const map = new Map<string, (typeof resolved)[number]["discontinued"][number]>();
    for (const r of resolved) for (const d of r.discontinued) map.set(d.ref.code, d);
    return [...map.values()];
  }, [resolved]);

  // 表示中の半期の単位数（ログイン中だけ。ADR 0018）。2Q にまたがる授業は集計で1回にまとめる
  const semesterRefs = useMemo(
    () => timetables.timetables.flatMap((t) => t.courses),
    [timetables.timetables],
  );
  const creditState = useTimetableCredits(semesterRefs, byCode);
  const marks = useMemo(() => creditMarks(creditState), [creditState]);

  // 開いている Q のタブは学期ごとに保存し、次回はそのタブで始める
  const termQuarters = term ? quartersOfTerm(term) : [];
  const savedView = useMemo(() => (term ? loadTimetableView(term) : undefined), [term]);

  // 画面が広くなければ（1536px 未満）Q をタブで切り替える
  const [chosenTab, setChosenTab] = useState<{ term: string; tab: Quarter }>();
  const savedTab =
    savedView?.tab && termQuarters.includes(savedView.tab) ? savedView.tab : undefined;
  const activeTab =
    (chosenTab?.term === term ? chosenTab?.tab : undefined) ?? savedTab ?? termQuarters[0];
  const selectTab = (tab: Quarter) => {
    if (!term) return;
    setChosenTab({ term, tab });
    saveTimetableView(term, { tab });
  };

  // 土曜日はふだん出さない。時間割（Q）ごとに、自分で出したときか土曜日の授業が入っているときだけ出す
  const [chosenSaturday, setChosenSaturday] = useState<{ term: string; quarters: Quarter[] }>();
  const saturdayQuarters =
    (chosenSaturday?.term === term ? chosenSaturday?.quarters : undefined) ??
    savedView?.saturday ??
    [];
  const toggleSaturday = (quarter: Quarter, show: boolean) => {
    if (!term) return;
    const { saturday } = withSaturday(loadTimetableView(term), quarter, show);
    setChosenSaturday({ term, quarters: saturday });
    saveTimetableView(term, { saturday });
  };

  const selectedCode = params.get("course");
  const selected = selectedCode ? byCode.get(selectedCode) : undefined;
  const setSelected = (code: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (code) next.set("course", code);
        else next.delete("course");
        return next;
      },
      { replace: true },
    );
  // コマを選んだときの「この時間の授業」（URL の slot。例: Q3-mon-1）
  const selectedSlot = parseSlotKey(params.get("slot"));
  // 追加・外すの後は、詳細と「この時間の授業」をまとめて閉じる
  const closeDialogs = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("course");
        next.delete("slot");
        return next;
      },
      { replace: true },
    );
  const setSlot = (slot: SlotPosition | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (slot) next.set("slot", slotKey(slot));
        else next.delete("slot");
        return next;
      },
      { replace: true },
    );

  const changeTerm = (next: string) => {
    setParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("term", next);
        params.delete("course");
        params.delete("slot");
        return params;
      },
      { replace: true },
    );
  };

  const loading = catalog.status === "loading" || (catalog.status === "ready" && courses === EMPTY);
  const searchLink = term ? `/courses?term=${term}` : "/courses";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">時間割</h1>
        <TermSelect term={term} terms={terms.data} onChange={changeTerm} />
      </div>

      {(terms.offline || catalog.offline) && <OfflineNotice />}

      {terms.status === "error" && !term ? (
        <ErrorMessage message={terms.error} />
      ) : catalog.status === "error" ? (
        <ErrorMessage message={catalog.error} />
      ) : loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          授業データを読み込んでいます…
        </p>
      ) : (
        <>
          {placed.length === 0 && discontinued.length === 0 && (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              まだ授業がありません。
              <Link to={searchLink} className="text-primary underline underline-offset-4">
                授業を探す
              </Link>
              から「時間割に追加」してください。
            </p>
          )}

          {resolved.length > 1 && (
            <div
              role="tablist"
              aria-label="Q"
              className="flex gap-1 rounded-lg bg-muted p-1 2xl:hidden"
            >
              {resolved.map((r) => {
                const quarter = toCatalogQuarter(r.quarter);
                return (
                  <button
                    key={r.quarter}
                    type="button"
                    role="tab"
                    aria-selected={quarter === activeTab}
                    onClick={() => selectTab(quarter)}
                    className={cn(
                      "flex-1 rounded-md py-1.5 text-sm font-medium",
                      quarter === activeTab ? "bg-background shadow-xs" : "text-muted-foreground",
                    )}
                  >
                    {quarterLabel(quarter)}（{r.courses.length}）
                  </button>
                );
              })}
            </div>
          )}

          <div className={cn("grid gap-6", resolved.length > 1 && "2xl:grid-cols-2")}>
            {resolved.map((r) => {
              const quarter = toCatalogQuarter(r.quarter);
              const conflicts = findConflicts(r.courses).filter((c) => c.quarter === quarter);
              const credits = totalCredits(r.courses);
              const noSlot = r.courses.filter((c) => c.slots.length === 0);
              const showSaturday = saturdayQuarters.includes(quarter);
              const saturdayPlaced = hasSaturday(r.courses, quarter);
              return (
                <section
                  key={r.quarter}
                  aria-label={quarterLabel(quarter)}
                  className={cn("min-w-0 space-y-3", quarter !== activeTab && "hidden 2xl:block")}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-bold">{quarterLabel(quarter)}</h2>
                    <p className="text-sm text-muted-foreground">
                      授業 {r.courses.length} 件
                      {credits !== null && r.courses.length > 0 && ` ・ ${credits} 単位`}
                    </p>
                  </div>

                  {/* 土曜日の授業が入っていれば常に出すので、切り替えは出さない */}
                  {!saturdayPlaced && (
                    <div className="-mt-2 flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={showSaturday}
                        aria-label={`${quarterLabel(quarter)}の時間割で土曜日を${showSaturday ? "隠す" : "表示"}`}
                        onClick={() => toggleSaturday(quarter, !showSaturday)}
                      >
                        {showSaturday ? <EyeOffIcon /> : <PlusIcon />}
                        {showSaturday ? "土曜日を隠す" : "土曜日を表示"}
                      </Button>
                    </div>
                  )}

                  <TimetableGrid
                    quarter={quarter}
                    courses={r.courses}
                    periods={periods}
                    days={visibleDays(r.courses, quarter, showSaturday)}
                    conflicts={new Set(conflicts.map(slotKey))}
                    colorOf={timetables.colorOf}
                    markOf={(code) => marks.get(code)}
                    onSelect={(c) => setSelected(c.code)}
                    onSelectSlot={setSlot}
                  />

                  {conflicts.length > 0 && (
                    <div
                      role="alert"
                      className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
                    >
                      <p className="flex items-center gap-1.5 font-medium text-destructive">
                        <TriangleAlertIcon className="size-4" />
                        重複しているコマがあります
                      </p>
                      <ul className="list-disc space-y-0.5 pl-5">
                        {conflicts.map((c) => (
                          <li key={slotKey(c)}>
                            {dayLabels[c.day]}
                            {c.period}: {c.courses.map((course) => course.name).join("・")}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {noSlot.length > 0 && (
                    <CourseListBox title="曜限の無い授業">
                      {noSlot.map((c) => (
                        <li key={c.code}>
                          <button
                            type="button"
                            className="text-left underline-offset-4 hover:underline"
                            onClick={() => setSelected(c.code)}
                          >
                            {c.name}
                          </button>
                        </li>
                      ))}
                    </CourseListBox>
                  )}
                </section>
              );
            })}
          </div>

          <TimetableCreditsPanel
            state={creditState}
            term={term}
            onSelectCourse={(c) => setSelected(c.code)}
          />

          {discontinued.length > 0 && term && (
            <CourseListBox title="開講されなくなった授業">
              {discontinued.map(({ ref, course }) => (
                <li key={ref.code} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 break-words">
                    {course?.name ?? "授業データに無い授業"}
                    <span className="ml-2 font-mono text-xs text-muted-foreground">{ref.code}</span>
                  </span>
                  <Button variant="outline" size="sm" onClick={() => timetables.remove(ref)}>
                    外す
                  </Button>
                </li>
              ))}
            </CourseListBox>
          )}
        </>
      )}

      {term && (
        <SlotCoursesDialog
          slot={selectedSlot}
          term={term}
          courses={courses}
          timetables={timetables}
          placed={placed}
          onClose={() => setSlot(null)}
          onSelectCourse={(c) => setSelected(c.code)}
        />
      )}

      <CourseDetailDialog
        course={selected}
        onClose={() => setSelected(null)}
        action={
          selected &&
          term && (
            <div className="space-y-4">
              {/* 時間割に入っている授業だけ、コマの色を選べる（ADR 0017） */}
              {timetables.has(selected.code) && (
                <CourseColorPicker
                  value={timetables.colorOf(selected.code)}
                  onChange={(color) => timetables.setColor({ term, code: selected.code }, color)}
                />
              )}
              <TimetableAction
                course={selected}
                term={term}
                timetables={timetables}
                placed={placed}
                onDone={closeDialogs}
              />
            </div>
          )
        }
      />
    </div>
  );
}

function CourseListBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm">
      <p className="font-medium">{title}</p>
      <ul className="space-y-1.5">{children}</ul>
    </div>
  );
}

function ErrorMessage({ message }: { message: string }) {
  return (
    <div role="alert" className="space-y-3 rounded-lg border border-destructive/40 p-4 text-sm">
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
        再読み込み
      </Button>
    </div>
  );
}
