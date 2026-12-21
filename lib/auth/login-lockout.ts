import crypto from "crypto";
import { clearAttempts, countAttempt } from "@/lib/rate-limit";

/**
 * Per-account login limit, on top of the per-IP one on the login page: an
 * attacker spreading guesses over many IPs still gets only this many per
 * account. Counted before the password is checked and cleared by a correct
 * one, so in effect only wrong passwords add up.
 */
export const MAX_LOGIN_ATTEMPTS = 10;
/** Wrong passwords on an account before logging in to it needs a CAPTCHA. */
export const CAPTCHA_AFTER_ATTEMPTS = 3;
const LOCKOUT_WINDOW_MS = 60 * 60_000;

const userKey = (userId: string) => `login-attempts:user:${userId}`;

// Unknown identifiers are counted too, so a lock doesn't reveal which
// accounts exist. Hashed: people type passwords into the wrong box.
function unknownKey(identifier: string): string {
  const hash = crypto.createHash("sha256").update(identifier.toLowerCase()).digest("hex");
  return `login-attempts:unknown:${hash}`;
}

/**
 * Keyed by user id when there is one, so a client can't be guessed at twice
 * over through their email and their Client ID.
 */
export async function countLoginAttempt(
  userId: string | undefined,
  identifier: string
): Promise<{ locked: boolean; needsCaptcha: boolean; nextNeedsCaptcha: boolean }> {
  const key = userId ? userKey(userId) : unknownKey(identifier);
  const count = await countAttempt(key, MAX_LOGIN_ATTEMPTS, LOCKOUT_WINDOW_MS);
  return {
    locked: count > MAX_LOGIN_ATTEMPTS,
    needsCaptcha: count > CAPTCHA_AFTER_ATTEMPTS,
    nextNeedsCaptcha: count >= CAPTCHA_AFTER_ATTEMPTS,
  };
}

/**
 * Unlocks an account: after a correct login or a new password. Never throws,
 * since the login or reset itself already succeeded; the lock would still
 * expire on its own.
 */
export async function clearLoginAttempts(userId: string): Promise<void> {
  try {
    await clearAttempts(userKey(userId));
  } catch (err) {
    console.error("Failed to clear login attempts:", err);
  }
}
