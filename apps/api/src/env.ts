// Pages Functions のバインディング。名前は apps/web/wrangler.jsonc と合わせる（ADR 0002）
export type Bindings = {
  /** 授業データのインポートファイル（受け口）・卒業要件データ・学部コード対応表（ADR 0003・0009）、ログインユーザーの暗号文（追記のみ。ADR 0010） */
  DATA: R2Bucket;
  /** 授業マスタ（平文。ADR 0009）、ユーザー・包んだ鍵・最新バージョンのポインタ（ADR 0008・0010） */
  DB: D1Database;
};

export type AppEnv = { Bindings: Bindings };
