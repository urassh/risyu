import type { RequirementsBundle } from "@risyu/shared";
import socialMedia2026 from "../../../../data/import/requirements/social-media/2026.json";

// 卒業要件データ（ADR 0018）。取り込みのワークフローができるまでは、ビルド時に API に組み込む。
// data/import/requirements/** にファイルを足したら、ここにも足す（漏れは data.test.ts で分かる）。
// 中身の検証（スキーマ・整合性チェック）も data.test.ts で行う。

export const requirementFiles: Record<string, unknown> = {
  "social-media/2026.json": socialMedia2026,
};

export function requirementsBundle(): RequirementsBundle {
  return {
    schemaVersion: 1,
    requirements: Object.values(requirementFiles) as RequirementsBundle["requirements"],
  };
}
