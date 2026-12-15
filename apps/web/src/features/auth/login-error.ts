// callback の失敗（/?login_error=<コード>）を画面の文言にする

const MESSAGES: Record<string, string> = {
  cancelled: "ログインをキャンセルしました。",
  consent_required:
    "大学の設定でログインできない状態です。ログインしなくても授業一覧と時間割は使えます。",
  expired: "ログインの途中で時間が切れました。もう一度ログインしてください。",
  failed: "ログインできませんでした。時間をおいてもう一度お試しください。",
};

export const LOGIN_ERROR_PARAM = "login_error";

/** URL の login_error を文言にする。知らないコードは failed として扱う */
export function loginErrorMessage(code: string | null): string | null {
  if (code === null) return null;
  return MESSAGES[code] ?? (MESSAGES.failed as string);
}
