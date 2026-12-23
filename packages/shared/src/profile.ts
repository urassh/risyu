import { z } from "zod";
import { type Department, departmentSchema } from "./department";

// 卒業要件に使う学科・入学年度（ADR 0018 の `profile`）。
// vault（ADR 0010）ができるまでは localStorage の `risyu:profile` に置く。サーバーに送らない。ログアウトで消す。
// 授業一覧の絞り込みの入学年度（ADR 0015）・学科（ADR 0011）とは別の値で、互いに書き換えない。

export const PROFILE_KEY = "risyu:profile";

export const profileSchema = z.object({
  schemaVersion: z.literal(1),
  department: departmentSchema,
  entryYear: z.int().min(2000).max(2099),
  /** これまでに取った単位の合計（表示中の半期の時間割は含めない）。未入力なら無い */
  earnedCredits: z.number().nonnegative().max(300).optional(),
});

export type Profile = z.infer<typeof profileSchema>;

/** 保存されている値を読む。読めない・形式が違えば null（未設定） */
export function parseProfile(value: unknown): Profile | null {
  const result = profileSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function profile(department: Department, entryYear: number): Profile {
  return { schemaVersion: 1, department, entryYear };
}
