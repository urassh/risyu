import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageItems } from "../pagination";

type PaginationNavProps = {
  page: number;
  total: number;
  onChange: (page: number) => void;
};

export function PaginationNav({ page, total, onChange }: PaginationNavProps) {
  if (total <= 1) return null;
  return (
    <nav aria-label="ページ" className="flex items-center justify-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="前のページ"
      >
        <ChevronLeftIcon />
      </Button>
      {pageItems(page, total).map((item, index) =>
        item === "ellipsis" ? (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 省略記号は位置で区別する
            key={`ellipsis-${index}`}
            aria-hidden
            className="w-6 text-center text-muted-foreground"
          >
            …
          </span>
        ) : (
          <Button
            key={item}
            variant={item === page ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => onChange(item)}
            aria-label={`${item} ページ目`}
            aria-current={item === page ? "page" : undefined}
          >
            {item}
          </Button>
        ),
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={page >= total}
        onClick={() => onChange(page + 1)}
        aria-label="次のページ"
      >
        <ChevronRightIcon />
      </Button>
    </nav>
  );
}
