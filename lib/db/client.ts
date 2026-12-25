import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { withBuildRetry, withLiveRetry } from "./query-retry";
import * as schema from "./schema";

const send: typeof fetch = (...args) => fetch(...args);
// NEXT_PHASE is set by Next.js while it builds the site, never on the live site.
neonConfig.fetchFunction =
  process.env.NEXT_PHASE === "phase-production-build" ? withBuildRetry(send) : withLiveRetry(send);

export const db = drizzle(neon(process.env.DATABASE_URL!), { schema });
