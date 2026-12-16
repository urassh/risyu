import { z } from "zod";
import { departmentSchema } from "./department";

// 卒業要件データ（ADR 0018）。インポート形式は data/import/requirements/<dept>/<year>.json（ADR 0007）。
// 判定・集計はブラウザで行う（ADR 0006）。配信（/api/requirements）はログイン必須。

/** 区分・選択必修のまとまりの id（英小文字・数字・ハイフン） */
const idSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** 単位数。0.5 単位の科目があるので 0.5 刻みを許す */
const creditsSchema = z.number().nonnegative().multipleOf(0.5);

export const requirementCourseTypeSchema = z.enum(["required", "elective-required", "elective"]);

/** 数理科学分野（※MS）・データサイエンス分野（※DS） */
export const requirementTagSchema = z.enum(["MS", "DS"]);

export const requirementSourceSchema = z.object({
  title: z.string().min(1),
  url: z.url(),
  /** 元資料（学修要覧の PDF）の sha256。PDF はリポジトリに入れない */
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const requirementSubcategorySchema = z.object({
  id: idSchema,
  name: z.string().min(1),
});

export const requirementCategorySchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  /** 表示のまとまり（例: 基礎科目）。単位の条件は持たない */
  parent: z.string().min(1).optional(),
  minCredits: creditsSchema,
  /** 教育課程表の「○必修科目 n 単位を含む」。courses の必修の合計との照合に使う */
  requiredCredits: creditsSchema.optional(),
  /** 単位の条件を持たない下位の区分（例: 学科基盤科目・学科専門科目） */
  subcategories: z.array(requirementSubcategorySchema).optional(),
});

export const requirementElectiveGroupSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  category: idSchema,
  minCredits: creditsSchema,
});

export const requirementCourseSchema = z.object({
  name: z.string().min(1),
  /** 科目ナンバリング（例: SM-121）。照合には使わない */
  numbering: z.string().min(1).optional(),
  credits: creditsSchema,
  category: idSchema,
  subcategory: idSchema.optional(),
  type: requirementCourseTypeSchema,
  /** 選択必修のまとまり。type が elective-required のときは必須 */
  group: idSchema.optional(),
  tags: z.array(requirementTagSchema).optional(),
  /** 配当年次 */
  grade: z.int().min(1).max(4).optional(),
  /** 卒業要件に算入されない科目だけ false。省略時は true */
  countsToGraduation: z.boolean().optional(),
});

export const requirementTagRuleSchema = z.object({
  name: z.string().min(1),
  tags: z.array(requirementTagSchema).min(1),
  minCredits: creditsSchema,
  including: z
    .array(z.object({ tags: z.array(requirementTagSchema).min(1), minCredits: creditsSchema }))
    .optional(),
});

export const requirementCapSchema = z.object({
  /** 科目名の前方一致（「教養特別講義(…)」のように副題が付くため） */
  names: z.array(z.string().min(1)).min(1),
  maxCredits: creditsSchema,
});

export const requirementMilestoneSchema = z.object({
  name: z.string().min(1),
  minCredits: creditsSchema,
  minMonthsEnrolled: z.int().nonnegative(),
  requiredCourses: z.array(z.string().min(1)),
});

export const requirementsSchema = z.object({
  schemaVersion: z.literal(1),
  department: departmentSchema,
  entryYear: z.int().min(2000).max(2100),
  source: requirementSourceSchema,
  totalCredits: creditsSchema,
  freeElectiveCredits: creditsSchema,
  categories: z.array(requirementCategorySchema).min(1),
  electiveGroups: z.array(requirementElectiveGroupSchema),
  courses: z.array(requirementCourseSchema).min(1),
  tagRules: z.array(requirementTagRuleSchema),
  caps: z.array(requirementCapSchema),
  milestones: z.array(requirementMilestoneSchema),
});

/** /api/requirements の応答。全学科・全年度をまとめて返す（ADR 0006） */
export const requirementsBundleSchema = z.object({
  schemaVersion: z.literal(1),
  requirements: z.array(requirementsSchema),
});

export type RequirementCourseType = z.infer<typeof requirementCourseTypeSchema>;
export type RequirementTag = z.infer<typeof requirementTagSchema>;
export type RequirementCategory = z.infer<typeof requirementCategorySchema>;
export type RequirementElectiveGroup = z.infer<typeof requirementElectiveGroupSchema>;
export type RequirementCourse = z.infer<typeof requirementCourseSchema>;
export type Requirements = z.infer<typeof requirementsSchema>;
export type RequirementsBundle = z.infer<typeof requirementsBundleSchema>;

/**
 * 科目名の照合用の正規化（ADR 0018）。NFKC（全角英数・全角括弧を半角に）、空白の除去、括弧の統一。
 * 例: `ＬＡＮ環境演習` → `LAN環境演習`、`Reading and Writing（1a）` → `ReadingandWriting(1a)`
 */
export function normalizeSubjectName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .replace(/[[{【〔〈《]/g, "(")
    .replace(/[\]}】〕〉》]/g, ")");
}

export type RequirementIssue = {
  /** 問題のある場所（例: `courses[3].group`） */
  path: string;
  message: string;
};

/** 小数（0.5 刻み）の合計を比べるときの誤差 */
const EPSILON = 1e-9;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/**
 * 卒業要件データの整合性チェック（ADR 0018）。スキーマを通ったデータに対して使う。
 * 問題が無ければ空の配列を返す。
 */
export function checkRequirements(data: Requirements): RequirementIssue[] {
  const issues: RequirementIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  // 区分の id の重複
  const categories = new Map<string, RequirementCategory>();
  data.categories.forEach((category, i) => {
    if (categories.has(category.id))
      add(`categories[${i}].id`, `区分 ${category.id} が重複しています`);
    categories.set(category.id, category);
    const subIds = new Set<string>();
    category.subcategories?.forEach((sub, j) => {
      if (subIds.has(sub.id)) {
        add(`categories[${i}].subcategories[${j}].id`, `下位の区分 ${sub.id} が重複しています`);
      }
      subIds.add(sub.id);
    });
  });

  // 区分の最低単位の合計 ＋ 自由選択 ＝ 合計
  const minTotal = sum(data.categories.map((c) => c.minCredits)) + data.freeElectiveCredits;
  if (Math.abs(minTotal - data.totalCredits) > EPSILON) {
    add(
      "totalCredits",
      `区分の最低単位の合計と自由選択の和（${minTotal}）が合計（${data.totalCredits}）と一致しません`,
    );
  }

  // 選択必修のまとまり
  const groups = new Map<string, RequirementElectiveGroup>();
  data.electiveGroups.forEach((group, i) => {
    if (groups.has(group.id))
      add(`electiveGroups[${i}].id`, `まとまり ${group.id} が重複しています`);
    groups.set(group.id, group);
    if (!categories.has(group.category)) {
      add(`electiveGroups[${i}].category`, `区分 ${group.category} が定義されていません`);
    }
  });

  // 科目
  const names = new Map<string, number>();
  data.courses.forEach((course, i) => {
    const path = `courses[${i}]`;
    const category = categories.get(course.category);
    if (!category) add(`${path}.category`, `区分 ${course.category} が定義されていません`);
    if (course.subcategory !== undefined && category) {
      if (!category.subcategories?.some((sub) => sub.id === course.subcategory)) {
        add(
          `${path}.subcategory`,
          `区分 ${course.category} に下位の区分 ${course.subcategory} が定義されていません`,
        );
      }
    }
    if (course.type === "elective-required" && course.group === undefined) {
      add(`${path}.group`, `選択必修の科目「${course.name}」にまとまりがありません`);
    }
    if (course.type !== "elective-required" && course.group !== undefined) {
      add(`${path}.group`, `選択必修でない科目「${course.name}」にまとまりがあります`);
    }
    if (course.group !== undefined) {
      const group = groups.get(course.group);
      if (!group) add(`${path}.group`, `まとまり ${course.group} が定義されていません`);
      else if (group.category !== course.category) {
        add(
          `${path}.group`,
          `科目「${course.name}」の区分（${course.category}）とまとまり ${group.id} の区分（${group.category}）が違います`,
        );
      }
    }
    const normalized = normalizeSubjectName(course.name);
    const first = names.get(normalized);
    if (first !== undefined) {
      add(`${path}.name`, `科目名「${course.name}」が courses[${first}] と重複しています`);
    } else {
      names.set(normalized, i);
    }
  });

  // 区分ごとの必修の合計 ＝ requiredCredits
  data.categories.forEach((category, i) => {
    if (category.requiredCredits === undefined) return;
    const required = sum(
      data.courses
        .filter((c) => c.category === category.id && c.type === "required")
        .map((c) => c.credits),
    );
    if (Math.abs(required - category.requiredCredits) > EPSILON) {
      add(
        `categories[${i}].requiredCredits`,
        `区分 ${category.id} の必修の合計（${required}）が requiredCredits（${category.requiredCredits}）と一致しません`,
      );
    }
  });

  // 選択必修のまとまりの科目の合計 ≧ minCredits
  data.electiveGroups.forEach((group, i) => {
    const total = sum(data.courses.filter((c) => c.group === group.id).map((c) => c.credits));
    if (total + EPSILON < group.minCredits) {
      add(
        `electiveGroups[${i}].minCredits`,
        `まとまり ${group.id} の科目の合計（${total}）が minCredits（${group.minCredits}）に足りません`,
      );
    }
  });

  // 進級・着手の条件に挙げた科目がある
  data.milestones.forEach((milestone, i) => {
    milestone.requiredCourses.forEach((name, j) => {
      if (!names.has(normalizeSubjectName(name))) {
        add(`milestones[${i}].requiredCourses[${j}]`, `科目「${name}」が courses にありません`);
      }
    });
  });

  return issues;
}
