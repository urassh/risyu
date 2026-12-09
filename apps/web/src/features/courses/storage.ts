import {
  type CourseCatalog,
  courseCatalogSchema,
  type TermList,
  termListSchema,
} from "@risyu/shared";

// 取得した授業データのブラウザへの保存（ADR 0003）。学期ごとに localStorage に置く。
// 授業データは公開情報。ユーザーの検索語・絞り込み・学科はここに保存しない。

const PREFIX = "risyu:courses:v1";
const termsKey = `${PREFIX}:terms`;
const catalogKey = (term: string) => `${PREFIX}:catalog:${term}`;

function read<T>(key: string, parse: (value: unknown) => T | undefined): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return undefined;
    const value = parse(JSON.parse(raw));
    // 形式が変わって読めないデータは捨てる
    if (value === undefined) localStorage.removeItem(key);
    return value;
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 容量超過・プライベートモードなど。保存できなくても表示は続ける
  }
}

export function loadStoredCatalog(term: string): CourseCatalog | undefined {
  return read(catalogKey(term), (value) => {
    const result = courseCatalogSchema.safeParse(value);
    return result.success && result.data.term === term ? result.data : undefined;
  });
}

export function storeCatalog(catalog: CourseCatalog): void {
  write(catalogKey(catalog.term), catalog);
}

export function loadStoredTerms(): TermList | undefined {
  return read(termsKey, (value) => {
    const result = termListSchema.safeParse(value);
    return result.success ? result.data : undefined;
  });
}

export function storeTerms(terms: TermList): void {
  write(termsKey, terms);
}
