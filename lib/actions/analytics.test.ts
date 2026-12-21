import { beforeEach, describe, expect, it, vi } from "vitest";

let ip = "1.1.1.1";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": ip }) }));
vi.mock("@/lib/db/articles", () => ({ incrementArticleView: vi.fn(), incrementArticleShare: vi.fn() }));

const { incrementArticleView, incrementArticleShare } = await import("@/lib/db/articles");
const { trackArticleViewAction, trackArticleShareAction } = await import("./analytics");

// Runs on the rate limiter's in-memory fallback (no Upstash in tests).
describe("article counters", () => {
  beforeEach(() => vi.clearAllMocks());

  it("stops counting views from one IP on one article after the limit", async () => {
    ip = "1.1.1.1";
    for (let i = 0; i < 25; i++) await trackArticleViewAction("article-a");
    expect(incrementArticleView).toHaveBeenCalledTimes(20);

    await trackArticleViewAction("article-b");
    ip = "2.2.2.2";
    await trackArticleViewAction("article-a");
    expect(incrementArticleView).toHaveBeenCalledTimes(22);
  });

  it("limits shares separately from views", async () => {
    ip = "3.3.3.3";
    for (let i = 0; i < 15; i++) await trackArticleShareAction("article-a");
    expect(incrementArticleShare).toHaveBeenCalledTimes(10);
    await trackArticleViewAction("article-a");
    expect(incrementArticleView).toHaveBeenCalledTimes(1);
  });

  it("ignores anything that isn't a slug", async () => {
    for (const bad of ["", "a:b", "x".repeat(201), { slug: "a" }, null]) {
      await trackArticleViewAction(bad as string);
    }
    expect(incrementArticleView).not.toHaveBeenCalled();
  });
});
