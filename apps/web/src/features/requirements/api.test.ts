import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRequirements } from "./api";

function stubFetch(impl: () => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchRequirements", () => {
  it("parses the bundle", async () => {
    const fn = stubFetch(async () => Response.json({ schemaVersion: 1, requirements: [] }));
    expect(await fetchRequirements()).toEqual({
      status: "ok",
      data: { schemaVersion: 1, requirements: [] },
    });
    expect(fn).toHaveBeenCalledWith("/api/requirements", { cache: "no-cache" });
  });

  it("reports a missing session", async () => {
    stubFetch(async () => Response.json({ error: "ログインが必要です" }, { status: 401 }));
    expect(await fetchRequirements()).toEqual({ status: "unauthorized" });
  });

  it("reports server errors, invalid bodies and network failures", async () => {
    stubFetch(async () => new Response("", { status: 500 }));
    expect((await fetchRequirements()).status).toBe("error");
    stubFetch(async () => Response.json({ schemaVersion: 2 }));
    expect((await fetchRequirements()).status).toBe("error");
    stubFetch(async () => {
      throw new TypeError("offline");
    });
    expect((await fetchRequirements()).status).toBe("error");
  });
});
