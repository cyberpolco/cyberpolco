/**
 * Loud, once-per-instance log line for a security control that has silently
 * fallen back to a weaker mode because its configuration is missing (e.g.
 * rate limiting without Upstash, CAPTCHA without a Turnstile secret).
 *
 * Production only: local dev and tests run without these on purpose. Never
 * blocks the request: refusing to serve would take the whole site down over
 * a missing env var, which is worse than running degraded. The fixed
 * "SECURITY WARNING" prefix is what to search for or alert on in Vercel logs.
 */
const warned = new Set<string>();

export function warnSecurityDegraded(key: string, message: string): void {
  if (process.env.VERCEL_ENV !== "production") return;
  if (warned.has(key)) return;
  warned.add(key);
  console.error(`SECURITY WARNING [${key}]: ${message}`);
}

// Test-only: forget which warnings were already logged.
export function resetSecurityWarnings(): void {
  warned.clear();
}
