import type { CatalogCourse, Quarter } from "@risyu/shared";
import { SearchIcon, SlidersHorizontalIcon } from "lucide-react";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CourseDetailDialog } from "@/features/courses/components/course-detail-dialog";
import { CourseList } from "@/features/courses/components/course-list";
import { FilterPanel } from "@/features/courses/components/filter-panel";
import { PaginationNav } from "@/features/courses/components/pagination-nav";
import { OfflineNotice, resolveTerm, TermSelect } from "@/features/courses/components/term-select";
import {
  applyFilter,
  type CourseFilter,
  countActiveFilters,
  filterFromParams,
  filterToParams,
  quartersOfTerm,
} from "@/features/courses/filter";
import { useCatalog, useTerms } from "@/features/courses/hooks";
import { PAGE_SIZE, pageCount, pageSlice, parsePage } from "@/features/courses/pagination";
import { createSearchIndex, searchSuggestions } from "@/features/courses/search";
import {
  loadDepartmentPreference,
  onDepartmentPreferenceAdopted,
  saveDepartmentPreference,
} from "@/features/preferences/departments";
import { loadSearchQuarters, saveSearchQuarters } from "@/features/preferences/search-quarters";
import { TimetableAction } from "@/features/timetable/components/timetable-action";
import { useTermTimetables } from "@/features/timetable/hooks";

const EMPTY: CatalogCourse[] = [];

export function CourseSearchPage() {
  const [params, setParams] = useSearchParams();
  const terms = useTerms();

  const termParam = params.get("term");
  const term = resolveTerm(termParam, terms.data);
  const catalog = useCatalog(term);
  const courses = catalog.data?.term === term ? (catalog.data?.courses ?? EMPTY) : EMPTY;

  // 時間割（学期の2つの Q）。詳細のモーダルでの追加・外す・重なるコマの警告に使う（一覧には出さない）
  const timetables = useTermTimetables(term);
  const placed = useMemo(
    () => courses.filter((course) => timetables.has(course.code) && course.removedAt === null),
    [courses, timetables],
  );
  const renderAction = (course: CatalogCourse) =>
    term ? (
      <TimetableAction
        course={course}
        term={term}
        timetables={timetables}
        placed={placed}
        onDone={() => setSelected(null)}
      />
    ) : null;

  const filter = useMemo(() => filterFromParams(params), [params]);
  const updateFilter = (next: CourseFilter) => {
    // 選んだ学科は次回の既定として保存する（ADR 0011）
    if (next.departments.join(",") !== filter.departments.join(",")) {
      saveDepartmentPreference(next.departments);
    }
    // 選んだ Q も学期ごとに保存する（時間割の表示と同じ）
    if (term && next.quarters.join(",") !== filter.quarters.join(",")) {
      saveSearchQuarters(term, next.quarters);
    }
    setParams((prev) => filterToParams(next, prev), { replace: true });
  };

  // URL に学科が無ければ、保存した学科を選んだ状態で始める（URL の学科を優先。ADR 0011）
  // ログイン直後に学籍番号の学科が入ったとき（ADR 0015）も、URL に学科が無ければ同じように選ぶ
  const appliedPreference = useRef(false);
  useEffect(() => {
    const apply = () => {
      const saved = loadDepartmentPreference();
      if (saved.length === 0) return;
      setParams(
        (prev) => {
          if (prev.has("dept")) return prev;
          const next = new URLSearchParams(prev);
          next.set("dept", saved.join(","));
          return next;
        },
        { replace: true },
      );
    };
    if (!appliedPreference.current) {
      appliedPreference.current = true;
      apply();
    }
    return onDepartmentPreferenceAdopted(apply);
  }, [setParams]);

  // URL に Q が無ければ、その学期で保存した Q を選んだ状態で始める（URL を優先）。学期を変えたときも同じ
  const appliedQuartersFor = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!term || appliedQuartersFor.current === term) return;
    appliedQuartersFor.current = term;
    const saved = loadSearchQuarters(term).filter((q) => quartersOfTerm(term).includes(q));
    if (params.has("quarter") || saved.length === 0) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("quarter", saved.join(","));
        next.delete("page");
        return next;
      },
      { replace: true },
    );
  }, [term, params, setParams]);

  // 検索語は入力中は手元に持ち、少し待ってから URL に書く（IME の変換中に URL を書き換えないように）
  const [queryInput, setQueryInput] = useState(filter.query);
  const writtenQuery = useRef(filter.query);
  useEffect(() => {
    if (filter.query !== writtenQuery.current) {
      // 戻る・進むで URL が変わった
      writtenQuery.current = filter.query;
      setQueryInput(filter.query);
    }
  }, [filter.query]);
  useEffect(() => {
    if (queryInput === writtenQuery.current) return;
    const timer = setTimeout(() => {
      writtenQuery.current = queryInput;
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (queryInput) next.set("q", queryInput);
          else next.delete("q");
          next.delete("page");
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [queryInput, setParams]);

  const query = useDeferredValue(queryInput);
  const index = useMemo(() => createSearchIndex(courses), [courses]);
  const candidates = useMemo(() => index.search(query), [index, query]);
  const suggestions = useMemo(() => searchSuggestions(courses), [courses]);
  const suggestionsId = useId();
  const result = useMemo(() => applyFilter(candidates, filter), [candidates, filter]);

  const totalPages = pageCount(result.courses.length);
  const page = parsePage(params.get("page"), result.courses.length);
  const pageCourses = useMemo(() => pageSlice(result.courses, page), [result.courses, page]);
  const listTop = useRef<HTMLParagraphElement>(null);
  const changePage = (next: number) => {
    // ページ送りは履歴に残す（戻るで前のページへ）
    setParams((prev) => {
      const params = new URLSearchParams(prev);
      if (next > 1) params.set("page", String(next));
      else params.delete("page");
      return params;
    });
  };
  // ページ送り（戻る・進むも含む）のときだけ一覧の先頭を表示する。
  // 読み込み直後や、条件を変えて 1 ページ目に戻ったときはスクロールしない
  const pageParam = params.get("page");
  const otherParams = (() => {
    const rest = new URLSearchParams(params);
    rest.delete("page");
    return rest.toString();
  })();
  const previousLocation = useRef({ pageParam, otherParams });
  useEffect(() => {
    const previous = previousLocation.current;
    previousLocation.current = { pageParam, otherParams };
    if (previous.pageParam !== pageParam && previous.otherParams === otherParams) {
      listTop.current?.scrollIntoView({ block: "start" });
    }
  }, [pageParam, otherParams]);

  const [showFilters, setShowFilters] = useState(() => countActiveFilters(filter) > 0);
  // 絞り込みの欄の外をタップ・クリックしたら閉じる（スクロールでは閉じないよう click で見る）。Esc でも閉じる
  const filterPanelRef = useRef<HTMLDivElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!showFilters) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      // 押した要素が描き直しで消えていたら、欄の中か外か分からないので閉じない
      if (!target.isConnected) return;
      if (filterPanelRef.current?.contains(target)) return;
      if (filterButtonRef.current?.contains(target)) return;
      setShowFilters(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowFilters(false);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showFilters]);
  const activeFilters = countActiveFilters(filter);

  const selectedCode = params.get("course");
  const selected = selectedCode ? courses.find((c) => c.code === selectedCode) : undefined;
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

  // 学期・Q の選択（時間割と同じ）。Q を選ぶと絞り込みの Q をその Q だけにし、学期を選ぶと Q の絞り込みを外す
  const changeTerm = (next: string, quarter: Quarter | undefined) => {
    saveSearchQuarters(next, quarter ? [quarter] : []);
    setParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("term", next);
        if (quarter) params.set("quarter", quarter);
        else params.delete("quarter");
        if (next !== term) params.delete("course");
        params.delete("page");
        return params;
      },
      { replace: true },
    );
  };
  // 絞り込みの Q が1つだけのとき、選択にもその Q を出す
  const selectedQuarter = filter.quarters.length === 1 ? filter.quarters[0] : undefined;

  const offline = terms.offline || catalog.offline;

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-xl font-bold">授業を探す</h1>

      {offline && <OfflineNotice />}

      <div className="space-y-2">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="科目名・担当者・講義コード"
            aria-label="授業を検索"
            list={suggestionsId}
            autoComplete="off"
            className="pl-8"
          />
          <datalist id={suggestionsId}>
            {suggestions.map((term) => (
              <option key={term} value={term} />
            ))}
          </datalist>
        </div>
        <div className="flex flex-wrap gap-2">
          <TermSelect
            term={term}
            terms={terms.data}
            quarter={selectedQuarter}
            withQuarters
            onChange={changeTerm}
          />
          <Button
            ref={filterButtonRef}
            variant="outline"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className={showFilters ? "bg-accent" : undefined}
          >
            <SlidersHorizontalIcon />
            絞り込み
            {activeFilters > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-xs leading-5 text-primary-foreground">
                {activeFilters}
              </span>
            )}
          </Button>
        </div>
      </div>

      {showFilters && term && (
        <div ref={filterPanelRef}>
          <FilterPanel courses={courses} filter={filter} onChange={updateFilter} />
        </div>
      )}

      {terms.status === "error" && !term ? (
        <ErrorMessage message={terms.error} />
      ) : catalog.status === "error" ? (
        <ErrorMessage message={catalog.error} />
      ) : catalog.status === "loading" || courses === EMPTY ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          授業データを読み込んでいます…
        </p>
      ) : (
        <>
          <p
            ref={listTop}
            className="scroll-mt-16 text-sm text-muted-foreground"
            aria-live="polite"
          >
            該当 {result.courses.length} 件
            {totalPages > 1 &&
              `（${(page - 1) * PAGE_SIZE + 1}〜${Math.min(page * PAGE_SIZE, result.courses.length)} 件目）`}
          </p>
          {result.hiddenRetakeCount > 0 && (
            <p className="text-sm text-muted-foreground">
              ほかに再履修クラスが {result.hiddenRetakeCount} 件あります。
              <Button
                variant="link"
                className="h-auto p-0"
                onClick={() => updateFilter({ ...filter, includeRetake: true })}
              >
                再履修クラスも表示する
              </Button>
            </p>
          )}
          {result.courses.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              条件に合う授業がありません。検索語や絞り込みを変えてみてください
            </p>
          ) : (
            <>
              <CourseList courses={pageCourses} onSelect={(c) => setSelected(c.code)} />
              <PaginationNav page={page} total={totalPages} onChange={changePage} />
            </>
          )}
        </>
      )}

      <CourseDetailDialog
        course={selected}
        onClose={() => setSelected(null)}
        action={selected && renderAction(selected)}
      />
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
