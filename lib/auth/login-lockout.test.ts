import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTCHA_AFTER_ATTEMPTS, clearLoginAttempts, countLoginAttempt, MAX_LOGIN_ATTEMPTS } from "./login-lockout";

// Runs on the rate limiter's in-memory fallback (no Upstash in tests).
async function useUpAttempts(userId: string | undefined, identifier: string) {
  for (let i = 0; i < MAX_LOGIN_ATTEMPTS; i++) {
    expect((await countLoginAttempt(userId, identifier)).locked).toBe(false);
  }
}

describe("login lockout", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("locks one account after the limit, whichever identifier was used, and no other", async () => {
    await useUpAttempts("u1", "a@example.com");
    expect((await countLoginAttempt("u1", "STK-0001")).locked).toBe(true);
    expect((await countLoginAttempt("u2", "b@example.com")).locked).toBe(false);
  });

  it("locks unknown identifiers the same way, ignoring letter case", async () => {
    await useUpAttempts(undefined, "ghost@example.com");
    expect((await countLoginAttempt(undefined, "GHOST@example.com")).locked).toBe(true);
  });

  it("unlocks when cleared", async () => {
    await useUpAttempts("u3", "c@example.com");
    expect((await countLoginAttempt("u3", "c@example.com")).locked).toBe(true);
    await clearLoginAttempts("u3");
    expect((await countLoginAttempt("u3", "c@example.com")).locked).toBe(false);
  });

  it("unlocks by itself after an hour, even if attempts continue", async () => {
    await useUpAttempts("u4", "d@example.com");
    vi.advanceTimersByTime(59 * 60_000);
    expect((await countLoginAttempt("u4", "d@example.com")).locked).toBe(true);
    vi.advanceTimersByTime(2 * 60_000);
    expect((await countLoginAttempt("u4", "d@example.com")).locked).toBe(false);
  });

  it("asks for a CAPTCHA from the attempt after the third", async () => {
    const attempts = [];
    for (let i = 0; i <= CAPTCHA_AFTER_ATTEMPTS; i++) attempts.push(await countLoginAttempt("u5", "e@example.com"));
    expect(attempts.map((a) => a.needsCaptcha)).toEqual([false, false, false, true]);
    expect(attempts.map((a) => a.nextNeedsCaptcha)).toEqual([false, false, true, true]);
  });
});
