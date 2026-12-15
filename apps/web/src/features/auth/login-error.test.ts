import { describe, expect, it } from "vitest";
import { loginErrorMessage } from "./login-error";

describe("loginErrorMessage", () => {
  it("returns null without a code", () => {
    expect(loginErrorMessage(null)).toBeNull();
  });

  it("explains consent_required as a university setting", () => {
    expect(loginErrorMessage("consent_required")).toContain("大学の設定でログインできない状態です");
  });

  it("falls back to failed for unknown codes", () => {
    expect(loginErrorMessage("something")).toBe(loginErrorMessage("failed"));
  });
});
