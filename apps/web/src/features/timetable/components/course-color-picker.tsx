import type { CourseColor } from "@risyu/shared";
import { CheckIcon } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { coursePalette, paletteColor } from "../colors";

type CourseColorPickerProps = {
  /** 今の色。undefined なら既定の色 */
  value: CourseColor | undefined;
  onChange: (color: CourseColor | undefined) => void;
};

/** 時間割のコマの背景色を選ぶ（ADR 0017） */
export function CourseColorPicker({ value, onChange }: CourseColorPickerProps) {
  const name = useId();
  // 知らない id（新しい版で足された色）は、どれも選ばれていない表示にする
  const selected = paletteColor(value)?.id;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-xs text-muted-foreground">時間割での色</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-2">
        <Swatch
          name={name}
          label="既定の色"
          checked={value === undefined}
          onSelect={() => onChange(undefined)}
          className="border-dashed border-black/30 bg-primary/10"
        >
          {/* 灰色の候補と見分けられるように、既定の色は文字で示す */}
          <span className="text-[10px] font-medium">既定</span>
        </Swatch>
        {coursePalette.map((color) => (
          <Swatch
            key={color.id}
            name={name}
            label={color.label}
            checked={selected === color.id}
            onSelect={() => onChange(color.id)}
            style={{ backgroundColor: color.value }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Swatch({
  name,
  label,
  checked,
  onSelect,
  className,
  style,
  children,
}: {
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}) {
  return (
    <label
      title={label}
      style={style}
      className={cn(
        "mx-auto flex size-9 cursor-pointer items-center justify-center rounded-full border border-black/15 text-neutral-900 has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
        checked && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        aria-label={label}
        className="sr-only"
      />
      {checked ? <CheckIcon className="size-4" aria-hidden /> : children}
    </label>
  );
}
