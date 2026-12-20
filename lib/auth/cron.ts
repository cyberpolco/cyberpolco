import crypto from "crypto";

/**
 * Vercel Cron calls each job with `Authorization: Bearer <CRON_SECRET>`.
 * Refuses when the secret isn't configured (so a missing env var can never
 * turn "Bearer undefined" into a valid credential), and compares in constant
 * time. Every route under app/api/cron must check this first.
 */
export function isAuthorizedCronRequest(headers: Headers): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const provided = Buffer.from(headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}
