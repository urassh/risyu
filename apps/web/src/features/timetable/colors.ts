import type { CourseColor } from "@risyu/shared";

// 時間割のコマの背景色（ADR 0017）。保存するのは id だけで、色の値はここで決める。
// どれも淡い色にして、文字は濃い色のまま読めるようにする。

export type CoursePaletteColor = {
  id: CourseColor;
  /** 読み上げ・ツールチップ用の名前 */
  label: string;
  /** 背景色 */
  value: string;
};

export const coursePalette: readonly CoursePaletteColor[] = [
  { id: "rose", label: "ピンク", value: "#f2c4cd" },
  { id: "blush", label: "桜色", value: "#f6dcd6" },
  { id: "coral", label: "サーモン", value: "#f3b9a8" },
  { id: "apricot", label: "オレンジ", value: "#f6d6a4" },
  { id: "yellow", label: "黄色", value: "#f7e38f" },
  { id: "sand", label: "ベージュ", value: "#efe3c2" },
  { id: "lime", label: "黄緑", value: "#d8efc0" },
  { id: "sage", label: "緑", value: "#c3dcc0" },
  { id: "mint", label: "ミント", value: "#c7ebe5" },
  { id: "turquoise", label: "ターコイズ", value: "#a6e3e0" },
  { id: "sky", label: "水色", value: "#c6daf0" },
  { id: "periwinkle", label: "青紫", value: "#cfd3f7" },
  { id: "lavender", label: "ラベンダー", value: "#e2d2ec" },
  { id: "mauve", label: "藤色", value: "#e6d5de" },
  { id: "taupe", label: "グレージュ", value: "#dcd2cf" },
  { id: "stone", label: "グレー", value: "#e3e1dc" },
];

const byId = new Map(coursePalette.map((color) => [color.id, color]));

/** 色の id から色を引く。知らない id（新しい版で足された色など）は undefined（既定の色で表示） */
export function paletteColor(id: CourseColor | undefined): CoursePaletteColor | undefined {
  return id ? byId.get(id) : undefined;
}
