import { type CatalogCourse, termSchema } from "@risyu/shared";
import { ChevronDownIcon, SearchIcon, SlidersHorizontalIcon, WifiOffIcon } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CourseDetailDialog } from "@/features/courses/components/course-detail-dialog";
import { CourseList } from "@/features/courses/components/course-list";
import { FilterPanel } from "@/features/courses/components/filter-panel";
import { PaginationNav } from "@/features/courses/components/pagination-nav";
import {
  applyFilter,
  type CourseFilter,
  countActiveFilters,
  filterFromParams,
  filterToParams,
} from "@/features/courses/filter";
import { useCatalog, useTerms } from "@/features/courses/hooks";
import { PAGE_SIZE, pageCount, pageSlice, parsePage } from "@/features/courses/pagination";
import { createSearchIndex } from "@/features/courses/search";

const EMPTY: CatalogCourse[] = [];

function termLabel(term: string): string {
  const [year, semester] = term.split("-");
  return `${year}年度 ${semester === "spring" ? "前期" : "後期"}`;
}

export function CourseSearchPage() {
  const [params, setParams] = useSearchParams();
  const terms = useTerms();

  const termParam = params.get("term");
  const term =
    termParam && termSchema.safeParse(termParam).success ? termParam : terms.data?.terms[0]?.id;
  const catalog = useCatalog(term);
  const courses = catalog.data?.term === term ? (catalog.data?.courses ?? EMPTY) : EMPTY;

  const filter = useMemo(() => filterFromParams(params), [params]);
  const updateFilter = (next: CourseFilter) =>
    setParams((prev) => filterToParams(next, prev), { replace: true });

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

  const changeTerm = (next: string) =>
    setParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("term", next);
        // Q は学期ごとに違う
        params.delete("quarter");
        params.delete("course");
        params.delete("page");
        return params;
      },
      { replace: true },
    );

  const termOptions = terms.data?.terms.map((t) => t.id) ?? (term ? [term] : []);
  if (term && !termOptions.includes(term)) termOptions.unshift(term);
  const offline = terms.offline || catalog.offline;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">授業を探す</h1>

      {offline && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <WifiOffIcon className="size-4 shrink-0" />
          オフラインのため、保存済みの授業データを表示しています
        </p>
      )}

      <div className="space-y-2">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="科目名・担当者・講義コード"
            aria-label="授業を検索"
            className="pl-8"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {termOptions.length > 0 && (
            <div className="relative">
              <select
                aria-label="学期"
                value={term}
                onChange={(e) => changeTerm(e.target.value)}
                className="h-9 appearance-none rounded-md border bg-background pr-8 pl-3 text-sm font-medium shadow-xs outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
              >
                {termOptions.map((id) => (
                  <option key={id} value={id}>
                    {termLabel(id)}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          )}
          <Button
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
        <FilterPanel term={term} courses={courses} filter={filter} onChange={updateFilter} />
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

      <CourseDetailDialog course={selected} onClose={() => setSelected(null)} />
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
