const RETRY_DELAYS_MS = [1000, 3000, 6000];

/**
 * Wraps fetch for database queries made while the site is being built.
 * Neon can fail to answer for a moment (e.g. "Couldn't connect to compute
 * node"), and one failed query would otherwise fail the whole deploy.
 *
 * Build only: pages just read then, so repeating a query is harmless. On the
 * live site a repeated write could run twice, so it isn't used there. SQL
 * mistakes come back as 400 and aren't retried.
 */
export function withBuildRetry(send: typeof fetch, delays: number[] = RETRY_DELAYS_MS): typeof fetch {
  return async (input, init) => {
    for (const delay of delays) {
      let reason: string;
      try {
        const res = await send(input, init);
        if (res.status < 500) return res;
        reason = `HTTP ${res.status}`;
      } catch (err) {
        reason = err instanceof Error ? err.message : "network error";
      }
      console.warn(`Database didn't answer during the build (${reason}); trying again in ${delay / 1000}s.`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    return send(input, init);
  };
}
