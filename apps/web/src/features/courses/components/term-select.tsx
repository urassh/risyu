import { type TermList, termSchema } from "@risyu/shared";
import { ChevronDownIcon, WifiOffIcon } from "lucide-react";
import { termLabel } from "../format";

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
  onChange: (term: string) => void;
};

export function TermSelect({ term, terms, onChange }: TermSelectProps) {
  const options = terms?.terms.map((t) => t.id) ?? [];
  if (term && !options.includes(term)) options.unshift(term);
  if (options.length === 0) return null;
  return (
    <div className="relative">
      <select
        aria-label="学期"
        value={term}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 appearance-none rounded-md border bg-background pr-8 pl-3 text-sm font-medium shadow-xs outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
      >
        {options.map((id) => (
          <option key={id} value={id}>
            {termLabel(id)}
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
