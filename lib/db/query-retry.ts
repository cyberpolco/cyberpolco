const BUILD_DELAYS_MS = [1000, 3000, 6000];
// Shorter: a visitor is waiting.
const LIVE_DELAYS_MS = [500, 1500, 4000];

// What Neon answers when it couldn't reach the database at all.
const NEVER_REACHED = [
  "Couldn't connect to compute node",
  "Control plane request failed",
  "Timed out waiting for the endpoint to become active",
];

type Send = typeof fetch;

/**
 * For the live site: tries again only when Neon says the query never reached
 * the database, so nothing (a payment, a sign-up) can be saved twice. A lost
 * connection isn't retried: the query may have run before it dropped.
 */
export function withLiveRetry(send: Send, delays: number[] = LIVE_DELAYS_MS): Send {
  return async (input, init) => {
    for (const delay of delays) {
      const res = await send(input, init);
      const reason = await neverReachedReason(res);
      if (!reason) return res;
      await waitBeforeRetry(reason, delay);
    }
    return send(input, init);
  };
}

async function neverReachedReason(res: Response): Promise<string | undefined> {
  if (res.status < 500) return undefined;
  try {
    // A copy: the caller still has to read the original.
    const body = await res.clone().json();
    if (body?.["neon:retryable"] !== true) return undefined;
    return NEVER_REACHED.find((message) => String(body.message).startsWith(message));
  } catch {
    return undefined;
  }
}

/**
 * For the build, where one failed query would fail the whole deploy: tries
 * again after any server error or lost connection. Pages just read then, so
 * repeating a query is harmless. SQL mistakes come back as 400 and aren't
 * retried.
 */
export function withBuildRetry(send: Send, delays: number[] = BUILD_DELAYS_MS): Send {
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
      await waitBeforeRetry(reason, delay);
    }
    return send(input, init);
  };
}

async function waitBeforeRetry(reason: string, delay: number): Promise<void> {
  console.warn(`Database didn't answer (${reason}); trying again in ${delay / 1000}s.`);
  await new Promise((resolve) => setTimeout(resolve, delay));
}
