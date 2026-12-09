import { type CatalogCourse, type Quarter, quarterSchema } from "@risyu/shared";
import { TriangleAlertIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { CourseDetailDialog } from "@/features/courses/components/course-detail-dialog";
import { OfflineNotice, resolveTerm, TermSelect } from "@/features/courses/components/term-select";
import { quartersOfTerm } from "@/features/courses/filter";
import { dayLabels, quarterLabel } from "@/features/courses/format";
import { useCatalog, useTerms } from "@/features/courses/hooks";
import { loadTimetableView, saveTimetableView } from "@/features/preferences/timetable-view";
import { SlotCoursesDialog } from "@/features/timetable/components/slot-courses-dialog";
import { TimetableAction } from "@/features/timetable/components/timetable-action";
import { TimetableGrid } from "@/features/timetable/components/timetable-grid";
import { useTermTimetables } from "@/features/timetable/hooks";
import {
  findConflicts,
  maxPeriod,
  parseSlotKey,
  resolveTimetable,
  type SlotPosition,
  slotKey,
  toCatalogQuarter,
  totalCredits,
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

  // 学期・Q の選択で Q を1つに絞れる（URL の quarter。例: Q3）。絞っていなければ学期の両方の Q を出す
  const quarterParam = quarterSchema.safeParse(params.get("quarter"));
  const onlyQuarter =
    term && quarterParam.success && quartersOfTerm(term).includes(quarterParam.data)
      ? quarterParam.data
      : undefined;
  const shown = onlyQuarter
    ? resolved.filter((r) => toCatalogQuarter(r.quarter) === onlyQuarter)
    : resolved;

  // 表示（選んだ Q・開いているタブ）は学期ごとに保存し、次回はその状態で始める
  const termQuarters = term ? quartersOfTerm(term) : [];
  const savedView = useMemo(() => (term ? loadTimetableView(term) : undefined), [term]);
  // URL に quarter が無ければ、保存した Q で始める（URL を優先）
  const appliedViewFor = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!term || appliedViewFor.current === term) return;
    appliedViewFor.current = term;
    const saved = savedView?.quarter;
    if (params.has("quarter") || !saved || !quartersOfTerm(term).includes(saved)) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("quarter", saved);
        return next;
      },
      { replace: true },
    );
  }, [term, savedView, params, setParams]);

  // 両方の Q を出すとき、スマートフォンでは Q をタブで切り替える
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

  const changeTerm = (next: string, quarter: Quarter | undefined) => {
    saveTimetableView(next, { quarter: quarter ?? null });
    setParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("term", next);
        if (quarter) params.set("quarter", quarter);
        else params.delete("quarter");
        params.delete("course");
        params.delete("slot");
        return params;
      },
      { replace: true },
    );
  };

  const loading = catalog.status === "loading" || (catalog.status === "ready" && courses === EMPTY);
  const searchLink = term ? `/?term=${term}` : "/";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">時間割</h1>
        <TermSelect
          term={term}
          terms={terms.data}
          quarter={onlyQuarter}
          withQuarters
          onChange={changeTerm}
        />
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

          {!onlyQuarter && (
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

          <div className={cn("grid gap-6", shown.length > 1 && "2xl:grid-cols-2")}>
            {shown.map((r) => {
              const quarter = toCatalogQuarter(r.quarter);
              const conflicts = findConflicts(r.courses).filter((c) => c.quarter === quarter);
              const credits = totalCredits(r.courses);
              const noSlot = r.courses.filter((c) => c.slots.length === 0);
              return (
                <section
                  key={r.quarter}
                  aria-label={quarterLabel(quarter)}
                  className={cn(
                    "min-w-0 space-y-3",
                    !onlyQuarter && quarter !== activeTab && "hidden 2xl:block",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-bold">{quarterLabel(quarter)}</h2>
                    <p className="text-sm text-muted-foreground">
                      授業 {r.courses.length} 件
                      {credits !== null && r.courses.length > 0 && ` ・ ${credits} 単位`}
                    </p>
                  </div>

                  <TimetableGrid
                    quarter={quarter}
                    courses={r.courses}
                    periods={periods}
                    conflicts={new Set(conflicts.map(slotKey))}
                    onSelect={(c) => setSelected(c.code)}
                    onSelectSlot={setSlot}
                  />

                  {credits === null && (
                    <p className="text-xs text-muted-foreground">
                      単位数の分からない授業があるため、単位数の合計は表示していません
                    </p>
                  )}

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
            <TimetableAction
              course={selected}
              term={term}
              timetables={timetables}
              placed={placed}
              onDone={closeDialogs}
            />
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
