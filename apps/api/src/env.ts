// Pages Functions のバインディング。名前は apps/web/wrangler.jsonc と合わせる（ADR 0002）
export type Bindings = {
  /** 授業データ・卒業要件データ・学部コード対応表（ADR 0003） */
  DATA: R2Bucket;
  /** ログインユーザーのデータ（暗号文のみ。ADR 0008） */
  DB: D1Database;
};

export type AppEnv = { Bindings: Bindings };
