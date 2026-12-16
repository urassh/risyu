import type { RequirementsBundle } from "@risyu/shared";
import designDataScience2023 from "../../../../data/import/requirements/design-data-science/2023.json";
import designDataScience2024 from "../../../../data/import/requirements/design-data-science/2024.json";
import designDataScience2025 from "../../../../data/import/requirements/design-data-science/2025.json";
import designDataScience2026 from "../../../../data/import/requirements/design-data-science/2026.json";
import envCreation2023 from "../../../../data/import/requirements/env-creation/2023.json";
import envCreation2024 from "../../../../data/import/requirements/env-creation/2024.json";
import envCreation2025 from "../../../../data/import/requirements/env-creation/2025.json";
import envCreation2026 from "../../../../data/import/requirements/env-creation/2026.json";
import envManagementSystems2023 from "../../../../data/import/requirements/env-management-systems/2023.json";
import envManagementSystems2024 from "../../../../data/import/requirements/env-management-systems/2024.json";
import envManagementSystems2025 from "../../../../data/import/requirements/env-management-systems/2025.json";
import envManagementSystems2026 from "../../../../data/import/requirements/env-management-systems/2026.json";
import informationSystems2023 from "../../../../data/import/requirements/information-systems/2023.json";
import informationSystems2024 from "../../../../data/import/requirements/information-systems/2024.json";
import informationSystems2025 from "../../../../data/import/requirements/information-systems/2025.json";
import informationSystems2026 from "../../../../data/import/requirements/information-systems/2026.json";
import socialMedia2023 from "../../../../data/import/requirements/social-media/2023.json";
import socialMedia2024 from "../../../../data/import/requirements/social-media/2024.json";
import socialMedia2025 from "../../../../data/import/requirements/social-media/2025.json";
import socialMedia2026 from "../../../../data/import/requirements/social-media/2026.json";

// 卒業要件データ（ADR 0018）。取り込みのワークフローができるまでは、ビルド時に API に組み込む。
// data/import/requirements/** にファイルを足したら、ここにも足す（漏れは data.test.ts で分かる）。
// 中身の検証（スキーマ・整合性チェック）も data.test.ts で行う。

export const requirementFiles: Record<string, unknown> = {
  "env-creation/2023.json": envCreation2023,
  "env-creation/2024.json": envCreation2024,
  "env-creation/2025.json": envCreation2025,
  "env-creation/2026.json": envCreation2026,
  "env-management-systems/2023.json": envManagementSystems2023,
  "env-management-systems/2024.json": envManagementSystems2024,
  "env-management-systems/2025.json": envManagementSystems2025,
  "env-management-systems/2026.json": envManagementSystems2026,
  "social-media/2023.json": socialMedia2023,
  "social-media/2024.json": socialMedia2024,
  "social-media/2025.json": socialMedia2025,
  "social-media/2026.json": socialMedia2026,
  "information-systems/2023.json": informationSystems2023,
  "information-systems/2024.json": informationSystems2024,
  "information-systems/2025.json": informationSystems2025,
  "information-systems/2026.json": informationSystems2026,
  "design-data-science/2023.json": designDataScience2023,
  "design-data-science/2024.json": designDataScience2024,
  "design-data-science/2025.json": designDataScience2025,
  "design-data-science/2026.json": designDataScience2026,
};

export function requirementsBundle(): RequirementsBundle {
  return {
    schemaVersion: 1,
    requirements: Object.values(requirementFiles) as RequirementsBundle["requirements"],
  };
}
