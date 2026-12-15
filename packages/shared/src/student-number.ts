import type { Department } from "./department";

// 学籍番号の取り出し（ADR 0012）と分解（ADR 0013）。
// 学籍番号は保存しない・ログに出さない。ここでは値を返すだけ。

const STUDENT_ADDRESS = /^g(\d{7})@tcu\.ac\.jp$/i;

/** 都市大の ID トークンのクレームから学籍番号7桁を取り出す。`preferred_username` を優先し、合わなければ `email` */
export function extractStudentNumber(claims: {
  preferred_username?: unknown;
  email?: unknown;
}): string | null {
  for (const value of [claims.preferred_username, claims.email]) {
    if (typeof value !== "string") continue;
    const match = STUDENT_ADDRESS.exec(value.trim());
    if (match?.[1]) return match[1];
  }
  return null;
}

/** アカウント名（`g` + 学籍番号）。画面の表示にだけ使う（ADR 0016） */
export function accountNameOf(studentNumber: string): string {
  return `g${studentNumber}`;
}

/** 学籍番号の学科コード → 学科（ADR 0013。入学年度によらず同じ表） */
export const departmentCodes = {
  "36": "env-creation",
  "37": "env-management-systems",
  "41": "social-media",
  "42": "information-systems",
  "46": "design-data-science",
} as const satisfies Record<string, Department>;

export type StudentNumberParts = {
  /** 西暦4桁 */
  entryYear: number;
  /** 学科コードが対応表にない場合は null（ユーザーが選ぶ） */
  department: Department | null;
};

/** 学籍番号（7桁）を入学年度と学科に分解する。7桁の数字でなければ null */
export function parseStudentNumber(studentNumber: string): StudentNumberParts | null {
  if (!/^\d{7}$/.test(studentNumber)) return null;
  const entryYear = 2000 + Number(studentNumber.slice(0, 2));
  const code = studentNumber.slice(2, 4);
  const department = Object.hasOwn(departmentCodes, code)
    ? departmentCodes[code as keyof typeof departmentCodes]
    : null;
  return { entryYear, department };
}
