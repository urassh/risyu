import {
  type CourseCatalog,
  courseCatalogSchema,
  type TermList,
  termListSchema,
} from "@risyu/shared";
import { loadStoredCatalog, loadStoredTerms, storeCatalog, storeTerms } from "./storage";

// 授業データの取得。保存済みのデータがあれば If-None-Match で再検証し、
// ネットワークに繋がらなければ保存済みのデータを返す（ADR 0003）。

export type Loaded<T> = {
  data: T;
  /** ネットワークに繋がらず、保存済みのデータを返した */
  offline: boolean;
};

export class CourseApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

async function request(path: string, init?: RequestInit): Promise<Response | undefined> {
  try {
    return await fetch(path, init);
  } catch {
    // オフライン・DNS 失敗など
    return undefined;
  }
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body.error === "string") return body.error;
  } catch {
    // 本文が JSON でない
  }
  return `授業データを取得できませんでした（${res.status}）`;
}

export async function fetchTerms(): Promise<Loaded<TermList>> {
  const stored = loadStoredTerms();
  const res = await request("/api/terms");
  if (!res) {
    if (stored) return { data: stored, offline: true };
    throw new CourseApiError("ネットワークに接続できません。接続を確認して再読み込みしてください");
  }
  if (!res.ok) {
    if (stored) return { data: stored, offline: false };
    throw new CourseApiError(await errorMessage(res), res.status);
  }
  const data = termListSchema.parse(await res.json());
  storeTerms(data);
  return { data, offline: false };
}

export async function fetchCatalog(term: string): Promise<Loaded<CourseCatalog>> {
  const stored = loadStoredCatalog(term);
  const res = await request(`/api/courses/${encodeURIComponent(term)}`, {
    headers: stored ? { "If-None-Match": `"${stored.version}"` } : {},
  });
  if (!res) {
    if (stored) return { data: stored, offline: true };
    throw new CourseApiError("ネットワークに接続できません。接続を確認して再読み込みしてください");
  }
  if (res.status === 304 && stored) return { data: stored, offline: false };
  if (!res.ok) {
    // サーバーの一時的な不調なら保存済みのデータで続ける
    if (stored && res.status >= 500) return { data: stored, offline: false };
    throw new CourseApiError(await errorMessage(res), res.status);
  }
  const data = courseCatalogSchema.parse(await res.json());
  storeCatalog(data);
  return { data, offline: false };
}
