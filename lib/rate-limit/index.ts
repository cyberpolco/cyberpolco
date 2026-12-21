import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { warnSecurityDegraded } from "@/lib/security-warnings";

/**
 * Rate limiter keyed by IP + route.
 *
 * Uses Upstash Redis when UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
 * are configured, so the limit holds across Vercel's separate serverless
 * instances/regions. Falls back to an in-memory counter otherwise, so local
 * dev works with zero setup — that fallback does NOT hold a consistent
 * limit in production, since each instance keeps its own counter.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

// One Ratelimit instance per distinct (limit, windowMs) pair — the Upstash
// client bakes the limit/window into the instance rather than taking them
// per call, so callers that pass custom values each get their own instance.
const redisLimiters = new Map<string, Ratelimit>();

function getRedisLimiter(limit: number, windowMs: number): Ratelimit {
  const cacheKey = `${limit}:${windowMs}`;
  let limiter = redisLimiters.get(cacheKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: redis!,
      limiter: Ratelimit.slidingWindow(limit, `${windowMs} ms`),
    });
    redisLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

export async function checkRateLimit(
  key: string,
  limit = 5,
  windowMs = 60_000
): Promise<{ success: boolean; remaining: number }> {
  if (redis) {
    const { success, remaining } = await getRedisLimiter(limit, windowMs).limit(key);
    return { success, remaining };
  }

  warnSecurityDegraded(
    "rate-limit",
    "UPSTASH_REDIS_REST_URL/TOKEN are not set: rate limits are counted per server instance only and can be exceeded."
  );

  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: limit - 1 };
  }

  if (bucket.count >= limit) {
    return { success: false, remaining: 0 };
  }

  bucket.count += 1;
  return { success: true, remaining: limit - bucket.count };
}

/**
 * Counts one attempt and returns how many there have been in this window
 * (more than `limit` means refuse). Unlike
 * checkRateLimit, the count can be cleared again (clearAttempts), on every
 * server at once: Upstash's limiter remembers blocked keys in each
 * instance's memory, so clearing one there doesn't unblock it everywhere.
 *
 * Counting and checking is one atomic step, so a burst of parallel attempts
 * can't slip through. The window starts at the first attempt and is not
 * extended by later ones, so a block never lasts longer than windowMs.
 */
export async function countAttempt(key: string, limit: number, windowMs: number): Promise<number> {
  if (!redis) {
    const { success, remaining } = await checkRateLimit(key, limit, windowMs);
    return success ? limit - remaining : limit + 1;
  }

  const [, count] = await redis
    .multi()
    .set(key, 0, { nx: true, px: windowMs })
    .incr(key)
    .exec<[unknown, number]>();
  return count;
}

export async function clearAttempts(key: string): Promise<void> {
  buckets.delete(key);
  if (redis) await redis.del(key);
}

/**
 * The visitor's IP, for rate-limit keys. Only reads headers Vercel's edge
 * sets itself, overwriting whatever the client sent, so a visitor can't
 * pick their own IP to dodge a limit.
 *
 * Deliberately NOT cf-connecting-ip: the site is served by Vercel directly,
 * not through Cloudflare, so that header would come straight from the
 * client and an attacker could send a fresh value on every request. Only
 * add it back if the site is ever put behind Cloudflare's proxy.
 */
export function getClientIp(headers: Headers): string {
  return (
    firstIp(headers.get("x-vercel-forwarded-for")) ||
    headers.get("x-real-ip")?.trim() ||
    firstIp(headers.get("x-forwarded-for")) ||
    "unknown"
  );
}

function firstIp(value: string | null): string | undefined {
  return value?.split(",")[0].trim() || undefined;
}
