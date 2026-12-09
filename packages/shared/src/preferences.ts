import { z } from "zod";
import { type Department, departmentSchema } from "./department";

// ゲストが絞り込みで選んだ学科（ADR 0011）。localStorage に置き、絞り込みの既定にだけ使う。

export const DEPARTMENT_PREFERENCE_KEY = "risyu:preferences:departments";

export const departmentPreferenceSchema = z.object({
  schemaVersion: z.literal(1),
  departments: z.array(departmentSchema),
});

export type DepartmentPreference = z.infer<typeof departmentPreferenceSchema>;

/** 保存されている値を読む。読めない・形式が違えば空（未選択） */
export function parseDepartmentPreference(value: unknown): Department[] {
  const result = departmentPreferenceSchema.safeParse(value);
  return result.success ? [...new Set(result.data.departments)] : [];
}

export function departmentPreference(departments: Department[]): DepartmentPreference {
  return { schemaVersion: 1, departments: [...new Set(departments)] };
}
