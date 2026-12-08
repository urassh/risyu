import { courseCatalogSchema, termListSchema } from "@risyu/shared";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../index";
import { sampleRows } from "./fixtures";
import type { CourseRepository } from "./repository";
import { matchesETag } from "./routes";

const VERSION = "5-249641bf9a21db4f";

function setup() {
  const repository: CourseRepository = {
    listTerms: vi.fn(async () => [
      { id: "2026-fall", year: 2026, semester: "fall" as const, version: VERSION },
    ]),
    latestVersion: vi.fn(async (term: string) => (term === "2026-fall" ? VERSION : null)),
    loadCourseRows: vi.fn(async () => sampleRows),
  };
  const app = createApp({ courseRepository: () => repository });
  return { app, repository };
}

describe("GET /api/courses/:term", () => {
  it("returns 400 for an invalid term", async () => {
    const { app } = setup();
    const res = await app.request("/api/courses/2026-winter");
    expect(res.status).toBe(400);
    expect(await res.json()).toHaveProperty("error");
  });

  it("returns 404 when the term has no import", async () => {
    const { app } = setup();
    const res = await app.request("/api/courses/2027-spring");
    expect(res.status).toBe(404);
    expect(await res.json()).toHaveProperty("error");
  });

  it("returns the catalog with ETag and Cache-Control", async () => {
    const { app } = setup();
    const res = await app.request("/api/courses/2026-fall");
    expect(res.status).toBe(200);
    expect(res.headers.get("ETag")).toBe(`"${VERSION}"`);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=300");
    const body = courseCatalogSchema.parse(await res.json());
    expect(body.term).toBe("2026-fall");
    expect(body.version).toBe(VERSION);
    expect(body.courses).toHaveLength(2);
  });

  it("returns 304 without reading courses when If-None-Match matches", async () => {
    const { app, repository } = setup();
    const res = await app.request("/api/courses/2026-fall", {
      headers: { "If-None-Match": `"${VERSION}"` },
    });
    expect(res.status).toBe(304);
    expect(res.headers.get("ETag")).toBe(`"${VERSION}"`);
    expect(await res.text()).toBe("");
    expect(repository.loadCourseRows).not.toHaveBeenCalled();
  });

  it("returns 200 when If-None-Match is stale", async () => {
    const { app } = setup();
    const res = await app.request("/api/courses/2026-fall", {
      headers: { "If-None-Match": '"4-0000000000000000"' },
    });
    expect(res.status).toBe(200);
  });
});

describe("GET /api/terms", () => {
  it("returns terms", async () => {
    const { app } = setup();
    const res = await app.request("/api/terms");
    expect(res.status).toBe(200);
    const body = termListSchema.parse(await res.json());
    expect(body.terms.map((t) => t.id)).toEqual(["2026-fall"]);
  });
});

describe("matchesETag", () => {
  it("handles lists, weak validators and *", () => {
    expect(matchesETag(undefined, '"a"')).toBe(false);
    expect(matchesETag('"b", W/"a"', '"a"')).toBe(true);
    expect(matchesETag("*", '"a"')).toBe(true);
    expect(matchesETag('"b"', '"a"')).toBe(false);
  });
});
