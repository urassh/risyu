import { type Quarter, quarterSchema, type TermList, termSchema } from "@risyu/shared";
import { ChevronDownIcon, WifiOffIcon } from "lucide-react";
import { quartersOfTerm } from "../filter";
import { quarterLabel, termLabel } from "../format";

/** URL の term（正しい形式のとき）か、最新の学期 */
export function resolveTerm(
  termParam: string | null,
  terms: TermList | undefined,
): string | undefined {
  return termParam && termSchema.safeParse(termParam).success ? termParam : terms?.terms[0]?.id;
}

type TermSelectProps = {
  term: string | undefined;
  terms: TermList | undefined;
  /** withQuarters のとき、選んでいる Q（undefined は学期の両方の Q） */
  quarter?: Quarter;
  /** 学期に加えて、その学期の Q（例: 3Q・4Q）も選べるようにする */
  withQuarters?: boolean;
  onChange: (term: string, quarter: Quarter | undefined) => void;
};

const SEPARATOR = "|";

export function TermSelect({ term, terms, quarter, withQuarters, onChange }: TermSelectProps) {
  const ids = terms?.terms.map((t) => t.id) ?? [];
  if (term && !ids.includes(term)) ids.unshift(term);
  if (ids.length === 0) return null;

  const options = ids.flatMap((id) => [
    { value: id, label: termLabel(id) },
    ...(withQuarters
      ? quartersOfTerm(id).map((q) => ({
          value: `${id}${SEPARATOR}${q}`,
          label: `${id.slice(0, 4)}年度 ${quarterLabel(q)}`,
        }))
      : []),
  ]);
  const value = term && withQuarters && quarter ? `${term}${SEPARATOR}${quarter}` : term;

  return (
    <div className="relative">
      <select
        aria-label={withQuarters ? "学期・Q" : "学期"}
        value={value}
        onChange={(e) => {
          const [id = "", q] = e.target.value.split(SEPARATOR);
          const parsed = quarterSchema.safeParse(q);
          onChange(id, parsed.success ? parsed.data : undefined);
        }}
        className="h-9 appearance-none rounded-md border bg-background pr-8 pl-3 text-sm font-medium shadow-xs outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export function OfflineNotice() {
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
    >
      <WifiOffIcon className="size-4 shrink-0" />
      オフラインのため、保存済みの授業データを表示しています
    </p>
  );
}
