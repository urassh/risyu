import { type RequirementsBundle, requirementsBundleSchema } from "@risyu/shared";

// 卒業要件データの取得（ADR 0006・0018）。ログイン中だけ呼ぶ。
// 取得したデータはメモリにだけ持ち、localStorage に保存しない（再検証はブラウザの HTTP キャッシュと ETag に任せる）。

export type RequirementsResult =
  | { status: "ok"; data: RequirementsBundle }
  /** セッションが無い・切れた */
  | { status: "unauthorized" }
  | { status: "error"; message: string };

export async function fetchRequirements(): Promise<RequirementsResult> {
  let res: Response;
  try {
    res = await fetch("/api/requirements", { cache: "no-cache" });
  } catch {
    return {
      status: "error",
      message: "ネットワークに接続できません。接続を確認して再読み込みしてください",
    };
  }
  if (res.status === 401) return { status: "unauthorized" };
  if (!res.ok) {
    return { status: "error", message: `卒業要件を取得できませんでした（${res.status}）` };
  }
  const parsed = requirementsBundleSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) {
    return { status: "error", message: "卒業要件の形式が正しくありません。再読み込みしてください" };
  }
  return { status: "ok", data: parsed.data };
}
