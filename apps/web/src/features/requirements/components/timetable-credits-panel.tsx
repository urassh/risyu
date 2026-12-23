import {
  type CatalogCourse,
  campusOfDepartment,
  type Department,
  departmentSchema,
  departments,
} from "@risyu/shared";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LoginButton } from "@/features/auth/components/auth-menu";
import { termLabel } from "@/features/courses/format";
import { saveEarnedCredits, saveProfile } from "@/features/preferences/profile";
import { markLabels, type TimetableCreditsState } from "../credits";

// 時間割の「単位数」の欄（ADR 0018、タスク 07）。学科・入学年度・集計の結果はサーバーに送らない

const yokohamaDepartments = departmentSchema.options.filter(
  (d) => campusOfDepartment(d) === "yokohama",
);

export function TimetableCreditsPanel({
  state,
  term,
  onSelectCourse,
}: {
  state: TimetableCreditsState;
  /** 表示中の学期（例: 2026-fall） */
  term: string | undefined;
  onSelectCourse: (course: CatalogCourse) => void;
}) {
  if (state.status === "hidden") return null;

  return (
    <section
      aria-labelledby="timetable-credits"
      className="space-y-3 rounded-lg border p-3 text-sm"
    >
      <h2 id="timetable-credits" className="font-bold">
        単位数
      </h2>
      <PanelBody state={state} term={term} onSelectCourse={onSelectCourse} />
    </section>
  );
}

function PanelBody({
  state,
  term,
  onSelectCourse,
}: {
  state: Exclude<TimetableCreditsState, { status: "hidden" }>;
  term: string | undefined;
  onSelectCourse: (course: CatalogCourse) => void;
}) {
  switch (state.status) {
    case "guest":
      return (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-muted-foreground">
            ログインすると、時間割の単位数を科目区分ごとに表示できます
          </p>
          <LoginButton />
        </div>
      );
    case "no-profile":
      return <ProfileForm entryYear={state.entryYear} />;
    case "loading":
      return <p className="text-muted-foreground">卒業要件を読み込んでいます…</p>;
    case "error":
      return (
        <div role="alert" className="space-y-2">
          <p>{state.message}</p>
          <Button variant="outline" size="sm" onClick={state.reload}>
            再読み込み
          </Button>
        </div>
      );
    case "no-data":
      return (
        <p className="text-muted-foreground">
          {departments[state.profile.department].name} {state.profile.entryYear}
          年度入学の卒業要件はまだ準備中です
        </p>
      );
    case "ready":
      return <Summary state={state} term={term} onSelectCourse={onSelectCourse} />;
  }
}

function Summary({
  state,
  term,
  onSelectCourse,
}: {
  state: Extract<TimetableCreditsState, { status: "ready" }>;
  term: string | undefined;
  onSelectCourse: (course: CatalogCourse) => void;
}) {
  const { summary, profile } = state;
  const earned = profile.earnedCredits;
  const [editing, setEditing] = useState(false);
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span>
            累計{" "}
            <span className="text-lg font-bold tabular-nums">
              {earned !== undefined ? earned + summary.totalCredits : "—"}
            </span>{" "}
            単位
          </span>
          <span className="text-muted-foreground tabular-nums">
            （+{summary.totalCredits}
            {term && ` ${termLabel(term)}`}）
          </span>
          {earned !== undefined && !editing && (
            <button
              type="button"
              className="text-xs text-primary underline underline-offset-4"
              onClick={() => setEditing(true)}
            >
              これまでの単位を直す
            </button>
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {departments[profile.department].name}・{profile.entryYear}年度入学
        </p>
      </div>
      {(earned === undefined || editing) && (
        <EarnedCreditsForm initial={earned} onDone={() => setEditing(false)} />
      )}

      <table className="w-full text-left">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="py-1 font-medium">
              区分
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              時間割
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              卒業要件
            </th>
          </tr>
        </thead>
        <tbody>
          {summary.categories.map((category) => (
            <CategoryRows key={category.id} category={category} />
          ))}
          <tr className="border-t">
            <th scope="row" className="py-1.5 font-medium">
              自由選択
            </th>
            <td className="py-1.5 text-right tabular-nums">{summary.freeElective.credits}</td>
            <td className="py-1.5 text-right text-muted-foreground tabular-nums">
              {summary.freeElective.minCredits}
            </td>
          </tr>
          {summary.freeElective.fromOverflow > 0 && (
            <SubRow name="区分の最低単位を超えた分" credits={summary.freeElective.fromOverflow} />
          )}
          {summary.freeElective.fromUnmatched > 0 && (
            <SubRow name="他学科・他学部の授業など" credits={summary.freeElective.fromUnmatched} />
          )}
        </tbody>
      </table>

      {summary.marked.length > 0 && (
        <CourseList title="必修・選択必修の授業">
          {summary.marked.map(({ course, mark }) => (
            <li key={course.code}>
              <CourseButton course={course} onSelect={onSelectCourse} />
              <span className="ml-1 text-muted-foreground">（{markLabels[mark]}）</span>
            </li>
          ))}
        </CourseList>
      )}

      {summary.notCounted.length > 0 && (
        <CourseList title="卒業要件に算入されない授業">
          {summary.notCounted.map(({ course, requirement }) => (
            <li key={course.code}>
              <CourseButton course={course} onSelect={onSelectCourse} />
              <span className="ml-2 text-xs text-muted-foreground">{requirement.credits} 単位</span>
            </li>
          ))}
        </CourseList>
      )}

      {summary.unmatched.length > 0 && (
        <CourseList title="自由選択に数えた授業">
          {summary.unmatched.map(({ course, credits }) => (
            <li key={course.code}>
              <CourseButton course={course} onSelect={onSelectCourse} />
              <span className="ml-2 text-xs text-muted-foreground">
                {credits !== null ? `${credits} 単位` : "単位数不明（合計に入れていません）"}
              </span>
            </li>
          ))}
        </CourseList>
      )}
    </div>
  );
}

function CategoryRows({
  category,
}: {
  category: Extract<TimetableCreditsState, { status: "ready" }>["summary"]["categories"][number];
}) {
  return (
    <>
      <tr className="border-t">
        <th scope="row" className="py-1.5 font-medium">
          {category.parent && (
            <span className="mr-1 text-xs font-normal text-muted-foreground">
              {category.parent}
            </span>
          )}
          {category.name}
        </th>
        <td className="py-1.5 text-right tabular-nums">
          {category.credits}
          {category.overflow > 0 && (
            <span className="ml-1 text-xs text-muted-foreground">（+{category.overflow}）</span>
          )}
        </td>
        <td className="py-1.5 text-right text-muted-foreground tabular-nums">
          {category.minCredits}
        </td>
      </tr>
      {category.subcategories.map((sub) => (
        <SubRow key={sub.id} name={sub.name} credits={sub.credits} />
      ))}
    </>
  );
}

function SubRow({ name, credits }: { name: string; credits: number }) {
  return (
    <tr>
      <th scope="row" className="py-1 pl-4 font-normal text-muted-foreground">
        {name}
      </th>
      <td className="py-1 text-right text-muted-foreground tabular-nums">{credits}</td>
      <td />
    </tr>
  );
}

function CourseList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="font-medium">{title}</p>
      <ul className="space-y-1">{children}</ul>
    </div>
  );
}

function CourseButton({
  course,
  onSelect,
}: {
  course: CatalogCourse;
  onSelect: (course: CatalogCourse) => void;
}) {
  return (
    <button
      type="button"
      className="text-left break-words underline-offset-4 hover:underline"
      onClick={() => onSelect(course)}
    >
      {course.name}
    </button>
  );
}

/** これまでに取った単位の合計（表示中の半期を除く）を入れる。この端末にだけ保存する */
function EarnedCreditsForm({ initial, onDone }: { initial?: number; onDone: () => void }) {
  const [value, setValue] = useState(initial !== undefined ? String(initial) : "");
  const credits = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(credits) && credits >= 0 && credits <= 300;
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        saveEarnedCredits(credits);
        onDone();
      }}
    >
      <label className="flex items-center gap-1">
        <span className="text-muted-foreground">これまでに取った単位</span>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={300}
          step={0.5}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-8 w-20 rounded-md border bg-background px-2 text-right tabular-nums"
        />
      </label>
      <Button type="submit" size="sm" disabled={!valid}>
        保存
      </Button>
      {initial !== undefined && (
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          やめる
        </Button>
      )}
      <p className="w-full text-xs text-muted-foreground">
        ポータルの成績画面の合計（この半期の分は含めない）。この端末にだけ保存します
      </p>
    </form>
  );
}

/** 学科が分からないとき（ログイン時の学科が null）に学科を選ぶ。入学年度はログインで決まった値を使う */
function ProfileForm({ entryYear }: { entryYear: number | null }) {
  const [department, setDepartment] = useState<Department | "">("");
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState<number | "">(entryYear ?? "");
  const years = Array.from({ length: 8 }, (_, i) => thisYear - i);

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (department && year) saveProfile(department, year);
      }}
    >
      <p className="text-muted-foreground">
        学科を選ぶと、時間割の単位数を科目区分ごとに表示します（この端末にだけ保存します）
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          <span className="sr-only">学科</span>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value as Department | "")}
            className="h-8 rounded-md border bg-background px-2"
          >
            <option value="">学科を選ぶ</option>
            {yokohamaDepartments.map((d) => (
              <option key={d} value={d}>
                {departments[d].name}
              </option>
            ))}
          </select>
        </label>
        {entryYear === null && (
          <label className="flex items-center gap-1">
            <span className="sr-only">入学年度</span>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value ? Number(e.target.value) : "")}
              className="h-8 rounded-md border bg-background px-2"
            >
              <option value="">入学年度を選ぶ</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}年度入学
                </option>
              ))}
            </select>
          </label>
        )}
        <Button type="submit" size="sm" disabled={!department || !year}>
          表示する
        </Button>
      </div>
    </form>
  );
}
