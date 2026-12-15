import {
  ACCOUNT_NAME_PREFERENCE_KEY,
  accountNamePreference,
  parseAccountNamePreference,
} from "@risyu/shared";

// ログイン中のアカウント名（`g` + 学籍番号。ADR 0016）。ヘッダーの表示にだけ使う。サーバーに送らない。

/** 保存されているアカウント名。無い・読めなければ null */
export function loadAccountName(): string | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_NAME_PREFERENCE_KEY);
    return raw === null ? null : parseAccountNamePreference(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveAccountName(accountName: string): void {
  try {
    localStorage.setItem(
      ACCOUNT_NAME_PREFERENCE_KEY,
      JSON.stringify(accountNamePreference(accountName)),
    );
  } catch {
    // 保存できなくても、ほかの機能は使える
  }
}

/** ログアウト・セッション切れで消す（共用の端末に残さない） */
export function clearAccountName(): void {
  try {
    localStorage.removeItem(ACCOUNT_NAME_PREFERENCE_KEY);
  } catch {
    // 消せなくても続ける
  }
}
