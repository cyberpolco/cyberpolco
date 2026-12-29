import type { Job } from "@/lib/db/jobs";

// Type-only: client components import this file, and lib/db/jobs opens a
// database connection when it loads.
export type { Job };
