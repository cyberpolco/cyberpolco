import crypto from "crypto";
import { clearAttempts, countAttempt } from "@/lib/rate-limit";

/**
 * Per-account login limit, on top of the per-IP one on the login page: an
 * attacker spreading guesses over many IPs still gets only this many per
 * account. Counted before the password is checked and cleared by a correct
 * one, so in effect only wrong passwords add up.
 */
export const MAX_LOGIN_ATTEMPTS = 10;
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
 * over through their email and their Client ID. False means locked.
 */
export function countLoginAttempt(userId: string | undefined, identifier: string): Promise<boolean> {
  return countAttempt(userId ? userKey(userId) : unknownKey(identifier), MAX_LOGIN_ATTEMPTS, LOCKOUT_WINDOW_MS);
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
