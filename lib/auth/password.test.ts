import { afterEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { hashPassword, PASSWORD_HASH_COST, verifyLoginPassword } from "./password";

const oldHash = bcrypt.hashSync("right-password", 10);
const currentHash = bcrypt.hashSync("right-password", PASSWORD_HASH_COST);

describe("hashPassword", () => {
  it("hashes at the current cost", async () => {
    expect(bcrypt.getRounds(await hashPassword("right-password"))).toBe(PASSWORD_HASH_COST);
  });
});

describe("verifyLoginPassword", () => {
  afterEach(() => vi.restoreAllMocks());

  it("accepts the right password on both old and current hashes", async () => {
    expect(await verifyLoginPassword("right-password", oldHash)).toBe(true);
    expect(await verifyLoginPassword("right-password", currentHash)).toBe(true);
  });

  it.each([
    ["an unknown account", undefined],
    ["an old cost-10 hash", oldHash],
    ["a current hash", currentHash],
  ])("does the same total work when it fails for %s", async (_label, storedHash) => {
    const hash = vi.spyOn(bcrypt, "hash");
    expect(await verifyLoginPassword("wrong-password", storedHash)).toBe(false);

    const compareWork = storedHash ? 2 ** bcrypt.getRounds(storedHash) : 0;
    const extraWork = hash.mock.calls.reduce((sum, call) => sum + 2 ** Number(call[1]), 0);
    expect(compareWork + extraWork).toBe(2 ** PASSWORD_HASH_COST);
  });
});
