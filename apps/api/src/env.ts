// Pages Functions のバインディング。名前は apps/web/wrangler.jsonc と合わせる（ADR 0002）
export type Bindings = {
  /** 授業データのインポートファイル（受け口）・卒業要件データ・学部コード対応表（ADR 0003・0009）、ログインユーザーの暗号文（追記のみ。ADR 0010） */
  DATA: R2Bucket;
  /** 授業マスタ（平文。ADR 0009）、ユーザー・包んだ鍵・最新バージョンのポインタ（ADR 0008・0010） */
  DB: D1Database;

  // ログイン（タスク 04）。未設定でも授業・時間割は使える
  /** "true" のときだけログインを使える。production は "false"（公開は別の PR） */
  AUTH_ENABLED?: string;
  /** この環境の origin（例: https://staging.risyu.pages.dev）。リダイレクト URI と Origin の確認に使う。Host ヘッダーは信用しない */
  APP_ORIGIN?: string;
  /** 環境ごとのアプリのクライアント ID（秘密ではない） */
  ENTRA_CLIENT_ID?: string;
  /** シークレット。環境ごと */
  ENTRA_CLIENT_SECRET?: string;
  /** シークレット。セッション・一時 Cookie の署名鍵（32 文字以上） */
  SESSION_SIGNING_KEY?: string;
  /** シークレット。ユーザー ID を作る鍵（32 文字以上）。一度決めたら変えない */
  USER_ID_HMAC_KEY?: string;
};

export type Variables = {
  /** requireSession が入れるログイン中のユーザー ID */
  userId: string;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
