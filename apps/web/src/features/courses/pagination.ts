// 一覧のページ分け。ページ番号は 1 始まりで、URL のクエリ `page` に持つ（1 ページ目は省く）。

export const PAGE_SIZE = 30;

export function pageCount(total: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** URL の値をページ番号にする。不正な値・範囲外は 1 か最後のページに丸める */
export function parsePage(value: string | null, total: number, pageSize = PAGE_SIZE): number {
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1) return 1;
  return Math.min(page, pageCount(total, pageSize));
}

export function pageSlice<T>(items: T[], page: number, pageSize = PAGE_SIZE): T[] {
  return items.slice((page - 1) * pageSize, page * pageSize);
}

export type PageItem = number | "ellipsis";

/**
 * ページ番号の並び。最初・最後・現在の前後を出し、間は省略する（スマートフォン幅で 7 個まで）。
 * 例: 現在 5 / 全 10 → 1 … 4 5 6 … 10
 */
export function pageItems(current: number, total: number): PageItem[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "ellipsis", total];
  if (current >= total - 3) {
    return [1, "ellipsis", total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, "ellipsis", current - 1, current, current + 1, "ellipsis", total];
}
