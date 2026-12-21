import { headers } from "next/headers";
import { addActivity } from "@/lib/db/activity-log";
import { getClientIp } from "@/lib/rate-limit";
import type { Role } from "@/lib/auth/roles";
import type { ActivityAction } from "./actions";

type Actor = { userId: string; email: string; role: Role };

/**
 * Records who did what. Call it once the action has succeeded, before any
 * redirect. Never throws: the action already happened, so failing here must
 * not tell the person it didn't.
 *
 * Never pass passwords, links or free text people typed. Refer to students,
 * clients and applicants by ID, not name: entries outlive deleted records.
 *
 * `actor` is null when it isn't a known account (a failed login).
 */
export async function logActivity(
  actor: Actor | null,
  action: ActivityAction,
  about: { target?: string | null; targetId?: string | null; details?: string } = {}
): Promise<void> {
  try {
    await addActivity({
      actorId: actor?.userId ?? null,
      actorEmail: actor?.email ?? null,
      actorRole: actor?.role ?? null,
      action,
      target: about.target ?? null,
      targetId: about.targetId ?? null,
      details: about.details ?? null,
      ip: getClientIp(await headers()),
    });
  } catch (err) {
    console.error(`Activity log: failed to record ${action}:`, err);
  }
}
