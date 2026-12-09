// 検索用の正規化（ADR 0007）。検索語と検索対象の両方に同じ処理をかけてから照合する。

const KATAKANA_START = 0x30a1; // ァ
const KATAKANA_END = 0x30f6; // ヶ
const KANA_OFFSET = 0x60; // ア(0x30A2) - あ(0x3042)

/**
 * 検索用に文字列を正規化する。
 * - NFKC（半角カナ → 全角、全角英数 → 半角 など）
 * - 英字を小文字に
 * - カタカナ → ひらがな
 * - 空白（全角・半角）の除去
 */
export function normalizeForSearch(value: string): string {
  let result = "";
  for (const char of value.normalize("NFKC").toLowerCase()) {
    const code = char.codePointAt(0) ?? 0;
    if (/\s/u.test(char)) continue;
    result +=
      code >= KATAKANA_START && code <= KATAKANA_END
        ? String.fromCodePoint(code - KANA_OFFSET)
        : char;
  }
  return result;
}
