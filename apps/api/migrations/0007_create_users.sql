-- ログインユーザー（ADR 0004・0008・タスク 04）。
-- id は HMAC-SHA256(USER_ID_HMAC_KEY, "entra:" + tid + ":" + oid) の base64url。
-- 名前・メールアドレス・学籍番号は保存しない。

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
