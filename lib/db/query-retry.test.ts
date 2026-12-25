import { beforeEach, describe, expect, it, vi } from "vitest";
import { withBuildRetry, withLiveRetry } from "./query-retry";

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

describe("withLiveRetry", () => {
  const down = (message = "Couldn't connect to compute node", retryable: unknown = true) =>
    new Response(JSON.stringify({ message, "neon:retryable": retryable }), { status: 500 });

  it.each([
    "Couldn't connect to compute node",
    "Control plane request failed",
    "Timed out waiting for the endpoint to become active",
  ])("tries the same query again after: %s", async (message) => {
    const send = vi.fn().mockResolvedValueOnce(down(message)).mockResolvedValueOnce(reply(200));
    const init = { method: "POST", body: "insert" };
    expect((await withLiveRetry(send, [0, 0])("https://db", init)).status).toBe(200);
    expect(send.mock.calls).toEqual([["https://db", init], ["https://db", init]]);
  });

  it.each([
    ["an unknown error", () => down("Server closed the connection")],
    ["an error Neon doesn't call retryable", () => down(undefined, false)],
    ["an answer that isn't JSON", () => new Response("Bad gateway", { status: 502 })],
    ["a mistake in the query", () => reply(400)],
  ])("sends only once after %s, since the query may have run", async (_, answer) => {
    const send = vi.fn(async () => answer());
    await withLiveRetry(send, [0, 0])("https://db");
    expect(send).toHaveBeenCalledOnce();
  });

  it("doesn't repeat a query whose connection was lost", async () => {
    const send = vi.fn().mockRejectedValue(new Error("reset"));
    await expect(withLiveRetry(send, [0, 0])("https://db")).rejects.toThrow("reset");
    expect(send).toHaveBeenCalledOnce();
  });

  it("gives up with a readable error when the database stays down", async () => {
    const send = vi.fn(async () => down());
    const res = await withLiveRetry(send, [0, 0])("https://db");
    expect(send).toHaveBeenCalledTimes(3);
    expect(await res.json()).toMatchObject({ message: "Couldn't connect to compute node" });
  });
});

it("the site's database client recovers from a short outage, with its real waiting time", async () => {
  const answer = { fields: [{ name: "n", dataTypeID: 23 }], rows: [["1"]], command: "SELECT", rowCount: 1, rowAsArray: true };
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ message: "Couldn't connect to compute node", "neon:retryable": true }), { status: 500 })
    )
    .mockResolvedValueOnce(new Response(JSON.stringify(answer)));
  vi.stubGlobal("fetch", send);
  vi.stubEnv("DATABASE_URL", "postgresql://a:b@db.invalid/x");
  try {
    const { db } = await import("./client");
    const { sql } = await import("drizzle-orm");
    expect((await db.execute(sql`select 1 as n`)).rows).toEqual([{ n: 1 }]);
    expect(send).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
