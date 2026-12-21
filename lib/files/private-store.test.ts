import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob", () => ({
  del: vi.fn(),
  get: vi.fn(),
  put: vi.fn(),
  issueSignedToken: vi.fn(),
  presignUrl: vi.fn(),
}));

const { del } = await import("@vercel/blob");
const { deleteStoredFile, privatePathname } = await import("./private-store");
const { fileHref } = await import("./href");

const PRIVATE = "https://priv1.private.blob.vercel-storage.com";
const PUBLIC = "https://pub1.public.blob.vercel-storage.com";

describe("private store", () => {
  beforeEach(() => {
    vi.mocked(del).mockReset();
    vi.stubEnv("PRIVATE_BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_Priv1_x");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_Pub1_y");
  });

  it("sends private files through the checked address, and leaves others alone", () => {
    expect(fileHref(`${PRIVATE}/cvs/1-a.pdf`)).toBe("/api/files/cvs/1-a.pdf");
    expect(fileHref(`${PUBLIC}/cvs/1-a.pdf`)).toBe(`${PUBLIC}/cvs/1-a.pdf`);
    expect(fileHref("#")).toBe("#");
  });

  it("recognises only our own store", () => {
    expect(privatePathname(`${PRIVATE}/cvs/1-a.pdf`)).toBe("cvs/1-a.pdf");
    expect(privatePathname("https://other.private.blob.vercel-storage.com/cvs/1-a.pdf")).toBeUndefined();
    expect(privatePathname("nonsense")).toBeUndefined();
  });

  it("deletes a file and the public original it came from", async () => {
    await deleteStoredFile(`${PRIVATE}/cvs/1-a.pdf`);
    expect(vi.mocked(del).mock.calls).toEqual([
      ["cvs/1-a.pdf", { token: "vercel_blob_rw_Priv1_x" }],
      ["cvs/1-a.pdf", { token: "vercel_blob_rw_Pub1_y" }],
    ]);
  });

  it("never deletes website images or files elsewhere", async () => {
    await deleteStoredFile(`${PUBLIC}/team-photos/1.png`);
    await deleteStoredFile("https://example.com/cvs/1-a.pdf");
    await deleteStoredFile("local-storage://cv.pdf");
    expect(del).not.toHaveBeenCalled();
  });
});
