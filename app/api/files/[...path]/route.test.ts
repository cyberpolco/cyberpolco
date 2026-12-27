import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/rbac", () => ({ getSession: vi.fn(async () => ({ role: "viewer" })) }));
vi.mock("@/lib/files/access", () => ({ canOpenFile: vi.fn(async () => true) }));
vi.mock("@/lib/files/private-store", () => ({
  openPrivateFile: vi.fn(),
  privateFileUrl: (p: string) => p,
  temporaryLink: vi.fn(async () => "https://direct"),
}));

const { getSession } = await import("@/lib/auth/rbac");
const { openPrivateFile, temporaryLink } = await import("@/lib/files/private-store");
const { GET } = await import("./route");

const open = (path: string, headers: Record<string, string> = {}) =>
  GET(new NextRequest(`https://x.io/api/files/${path}`, { headers }), {
    params: Promise.resolve({ path: path.split("?")[0].split("/") }),
  });

function stored(contentType: string, headers: Record<string, string> = {}) {
  vi.mocked(openPrivateFile).mockResolvedValue({
    statusCode: 200,
    stream: new Response("abcd").body,
    headers: new Headers(headers),
    blob: { contentType, size: 4, etag: "e" },
  } as never);
}

describe("/api/files", () => {
  beforeEach(() => {
    vi.mocked(openPrivateFile).mockReset();
    vi.mocked(temporaryLink).mockClear();
  });

  it("sends the part of an audio the player asked for", async () => {
    stored("audio/mpeg", { "content-range": "bytes 0-3/100" });
    const res = await open("lesson-audio/1-a.mp3", { range: "bytes=0-3" });
    expect(vi.mocked(openPrivateFile).mock.calls[0]).toEqual(["lesson-audio/1-a.mp3", undefined, "bytes=0-3"]);
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 0-3/100");
    expect(res.headers.get("content-length")).toBe("4");
  });

  it("sends the whole audio otherwise", async () => {
    stored("audio/mpeg");
    const res = await open("lesson-audio/1-a.mp3");
    expect(res.status).toBe(200);
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect(res.headers.get("content-disposition")).toContain("inline");
  });

  it("says so when the part doesn't exist", async () => {
    vi.mocked(openPrivateFile).mockRejectedValue(new Error("Vercel Blob: Failed to fetch blob: 416 Range Not Satisfiable"));
    expect((await open("lesson-audio/1-a.mp3", { range: "bytes=900-" })).status).toBe(416);
  });

  it("ignores ranges for other files", async () => {
    stored("application/pdf");
    expect((await open("lesson-materials/1-a.pdf", { range: "bytes=0-3" })).status).toBe(200);
    expect(vi.mocked(openPrivateFile).mock.calls[0][2]).toBeUndefined();
  });

  it("never gives a direct link to an audio", async () => {
    expect((await open("lesson-audio/1-a.mp3?link=1")).status).toBe(404);
    expect(temporaryLink).not.toHaveBeenCalled();
    expect((await open("lesson-materials/1-a.pptx?link=1")).status).toBe(200);
  });

  it("refuses visitors who aren't logged in", async () => {
    vi.mocked(getSession).mockResolvedValueOnce(null as never);
    expect((await open("lesson-audio/1-a.mp3")).status).toBe(401);
  });
});
