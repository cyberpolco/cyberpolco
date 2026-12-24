import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { withBuildRetry } from "./build-retry";
import * as schema from "./schema";

// Set by Next.js while it builds the site, never on the live site.
if (process.env.NEXT_PHASE === "phase-production-build") {
  neonConfig.fetchFunction = withBuildRetry((...args) => fetch(...args));
}

export const db = drizzle(neon(process.env.DATABASE_URL!), { schema });
