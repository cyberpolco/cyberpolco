import { sql } from "drizzle-orm";
import { db } from "./client";
import { loginIdCounters as loginIdCountersTable } from "./schema";

import { LOGIN_ID_DOMAIN, type LoginIdKind } from "@/lib/content/login-id-format";
import { siteDay } from "@/lib/utils/date-format";

export { LOGIN_ID_DOMAIN, type LoginIdKind };

// cpc + kind + NNN (yearly sequence, grows past 3 digits after 999) + YY,
// e.g. cpcac00126@cyberpolco.com for the first Academy learner of 2026.
export function formatLoginId(kind: LoginIdKind, sequence: number, year: number): string {
  const yy = String(year % 100).padStart(2, "0");
  return `cpc${kind}${String(sequence).padStart(3, "0")}${yy}@${LOGIN_ID_DOMAIN}`;
}

// One atomic upsert-and-increment, so concurrent activations (the webhook
// and the status-poll fallback racing, or two applicants paying at the same
// moment) each get a distinct number. `year` is a parameter rather than
// "now" so the Stage 3 migration can mint ids in a user's original join year.
export async function nextLoginId(kind: LoginIdKind, year: number = Number(siteDay().slice(0, 4))): Promise<string> {
  const [row] = await db
    .insert(loginIdCountersTable)
    .values({ kind, year, last: 1 })
    .onConflictDoUpdate({
      target: [loginIdCountersTable.kind, loginIdCountersTable.year],
      set: { last: sql`${loginIdCountersTable.last} + 1` },
    })
    .returning({ last: loginIdCountersTable.last });
  return formatLoginId(kind, row.last, year);
}
