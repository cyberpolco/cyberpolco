import { beforeEach, describe, expect, it, vi } from "vitest";
import { withBuildRetry } from "./build-retry";

const reply = (status: number) => new Response("{}", { status });

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("withBuildRetry", () => {
  it("tries again after a server error or a dropped connection", async () => {
    const send = vi.fn().mockResolvedValueOnce(reply(500)).mockRejectedValueOnce(new Error("reset")).mockResolvedValueOnce(reply(200));
    expect((await withBuildRetry(send, [0, 0, 0])("https://db")).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("doesn't retry a mistake in the query", async () => {
    const send = vi.fn().mockResolvedValue(reply(400));
    expect((await withBuildRetry(send, [0, 0])("https://db")).status).toBe(400);
    expect(send).toHaveBeenCalledOnce();
  });

  it("gives up with the real error when the database stays down", async () => {
    const send = vi.fn().mockRejectedValue(new Error("down"));
    await expect(withBuildRetry(send, [0, 0])("https://db")).rejects.toThrow("down");
    expect(send).toHaveBeenCalledTimes(3);
  });
});
