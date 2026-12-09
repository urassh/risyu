import {
  type CatalogCourse,
  type Department,
  daySchema,
  departmentSchema,
  departments,
  faculties,
  facultySchema,
} from "@risyu/shared";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { type CourseFilter, emptyFilter, PERIODS, quartersOfTerm, YEARS } from "../filter";
import { dayLabels, quarterLabel } from "../format";
import { Chip } from "./chip";

type FilterPanelProps = {
  term: string;
  courses: CatalogCourse[];
  filter: CourseFilter;
  onChange: (filter: CourseFilter) => void;
};

function toggle<T>(list: T[], value: T, on: boolean): T[] {
  return on ? [...list, value] : list.filter((item) => item !== value);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

export function FilterPanel({ term, courses, filter, onChange }: FilterPanelProps) {
  // 学期の授業に出てくる学科（と選択中の学科）を学部ごとにまとめる
  const departmentGroups = useMemo(() => {
    const used = new Set<Department>(filter.departments);
    for (const course of courses) {
      if (course.removedAt !== null) continue;
      for (const target of course.targets) used.add(target.department);
    }
    return facultySchema.options
      .map((faculty) => ({
        faculty,
        departments: departmentSchema.options.filter(
          (department) => used.has(department) && departments[department].faculty === faculty,
        ),
      }))
      .filter((group) => group.departments.length > 0);
  }, [courses, filter.departments]);

  const set = (patch: Partial<CourseFilter>) => onChange({ ...filter, ...patch });

  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <p className="text-sm font-medium">学科</p>
          <p className="text-xs text-muted-foreground">選んだ学科はこのブラウザに保存されます</p>
        </div>
        {departmentGroups.map((group) => (
          <div key={group.faculty} className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{faculties[group.faculty].name}</p>
            <div className="flex flex-wrap gap-2">
              {group.departments.map((department) => (
                <Chip
                  key={department}
                  pressed={filter.departments.includes(department)}
                  onPressedChange={(on) =>
                    set({ departments: toggle(filter.departments, department, on) })
                  }
                >
                  {departments[department].name}
                </Chip>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Section title="学年">
        {YEARS.map((year) => (
          <Chip
            key={year}
            pressed={filter.years.includes(year)}
            onPressedChange={(on) => set({ years: toggle(filter.years, year, on) })}
          >
            {year}年
          </Chip>
        ))}
      </Section>

      <Section title="Q">
        {quartersOfTerm(term).map((quarter) => (
          <Chip
            key={quarter}
            pressed={filter.quarters.includes(quarter)}
            onPressedChange={(on) => set({ quarters: toggle(filter.quarters, quarter, on) })}
          >
            {quarterLabel(quarter)}
          </Chip>
        ))}
      </Section>

      <Section title="曜日">
        {daySchema.options.map((day) => (
          <Chip
            key={day}
            pressed={filter.days.includes(day)}
            onPressedChange={(on) => set({ days: toggle(filter.days, day, on) })}
          >
            {dayLabels[day]}
          </Chip>
        ))}
      </Section>

      <Section title="時限">
        {PERIODS.map((period) => (
          <Chip
            key={period}
            pressed={filter.periods.includes(period)}
            onPressedChange={(on) => set({ periods: toggle(filter.periods, period, on) })}
          >
            {period}限
          </Chip>
        ))}
      </Section>

      <Section title="その他">
        <Chip pressed={filter.includeRetake} onPressedChange={(on) => set({ includeRetake: on })}>
          再履修クラスを含める
        </Chip>
      </Section>

      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange({ ...emptyFilter, query: filter.query })}
        >
          条件をクリア
        </Button>
      </div>
    </div>
  );
}
