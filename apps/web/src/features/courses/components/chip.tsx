import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ChipProps = {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  children: ReactNode;
  className?: string;
};

/** 複数選択の絞り込みに使うトグル */
export function Chip({ pressed, onPressedChange, children, className }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "inline-flex h-8 min-w-9 items-center justify-center rounded-full border px-3 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        pressed
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background hover:bg-accent",
        className,
      )}
    >
      {children}
    </button>
  );
}
