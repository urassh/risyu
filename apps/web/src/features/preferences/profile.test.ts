import { PROFILE_KEY } from "@risyu/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adoptProfile, clearProfile, loadProfile, saveEarnedCredits, saveProfile } from "./profile";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("window", new EventTarget());
});

describe("risyu:profile", () => {
  it("creates the profile on login only when there is none", () => {
    expect(adoptProfile("social-media", 2026)).toBe(true);
    // もう一度ログインしても上書きしない
    expect(adoptProfile("information-systems", 2025)).toBe(false);
    expect(loadProfile()).toEqual({
      schemaVersion: 1,
      department: "social-media",
      entryYear: 2026,
    });
  });

  it("keeps the value the user chose", () => {
    saveProfile("design-data-science", 2025);
    adoptProfile("social-media", 2026);
    expect(loadProfile()?.department).toBe("design-data-science");
  });

  it("saves and removes the credits earned so far", () => {
    saveEarnedCredits(40);
    // 学科・入学年度が無ければ保存しない
    expect(loadProfile()).toBeNull();

    saveProfile("social-media", 2026);
    saveEarnedCredits(62.5);
    expect(loadProfile()).toEqual({
      schemaVersion: 1,
      department: "social-media",
      entryYear: 2026,
      earnedCredits: 62.5,
    });
    saveEarnedCredits(null);
    expect(loadProfile()?.earnedCredits).toBeUndefined();
  });

  it("is cleared on logout", () => {
    saveProfile("social-media", 2026);
    clearProfile();
    expect(loadProfile()).toBeNull();
    expect(localStorage.getItem(PROFILE_KEY)).toBeNull();
  });

  it("treats a broken value as unset", () => {
    localStorage.setItem(PROFILE_KEY, "{broken");
    expect(loadProfile()).toBeNull();
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ schemaVersion: 2 }));
    expect(loadProfile()).toBeNull();
  });
});
