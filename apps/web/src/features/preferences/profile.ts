import { type Department, PROFILE_KEY, type Profile, parseProfile, profile } from "@risyu/shared";
import { useSyncExternalStore } from "react";

// 卒業要件に使う学科・入学年度（ADR 0018）。vault ができるまでは localStorage の `risyu:profile`。
// サーバーに送らない。URL に入れない。ログアウト・セッション切れで消す。

const CHANGED_EVENT = "risyu:profile-changed";

let cache: { raw: string | null; value: Profile | null } = { raw: null, value: null };

function readRaw(): string | null {
  try {
    return localStorage.getItem(PROFILE_KEY);
  } catch {
    return null;
  }
}

/** 保存されている学科・入学年度。無い・読めなければ null */
export function loadProfile(): Profile | null {
  const raw = readRaw();
  if (raw === cache.raw) return cache.value;
  let value: Profile | null = null;
  if (raw !== null) {
    try {
      value = parseProfile(JSON.parse(raw));
    } catch {
      value = null;
    }
  }
  cache = { raw, value };
  return value;
}

export function saveProfile(department: Department, entryYear: number): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile(department, entryYear)));
  } catch {
    // 保存できなくても、この画面の表示は続ける
  }
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

/** これまでに取った単位の合計を保存する。null で消す。学科・入学年度が無ければ何もしない */
export function saveEarnedCredits(credits: number | null): void {
  const current = loadProfile();
  if (!current) return;
  const { earnedCredits: _, ...rest } = current;
  const next: Profile = credits === null ? rest : { ...rest, earnedCredits: credits };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  } catch {
    // 保存できなくても、この画面の表示は続ける
  }
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

/** まだ無いときだけ作る（ユーザーが選んだ値を上書きしない）。作ったら true */
export function adoptProfile(department: Department, entryYear: number): boolean {
  if (loadProfile()) return false;
  saveProfile(department, entryYear);
  return true;
}

/** ログアウト・セッション切れで消す（共用の端末に残さない） */
export function clearProfile(): void {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // 消せなくても続ける
  }
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, listener);
  // ほかのタブでの変更
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function useProfile(): Profile | null {
  return useSyncExternalStore(subscribe, loadProfile, () => null);
}
