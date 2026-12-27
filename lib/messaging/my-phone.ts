import type { SessionPayload } from "@/lib/auth/session";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { getUserById } from "@/lib/db/users";
import { canonicalPhone } from "./notify";

/** The number this account's notifications go to; undefined if it has none that works. */
export async function myNotificationPhone(
  session: SessionPayload
): Promise<{ phone: string; audience: "staff" | "client" } | undefined> {
  if (session.role === "technician" || session.role === "super_admin") {
    const phone = canonicalPhone((await getUserById(session.userId))?.phone);
    return phone ? { phone, audience: "staff" } : undefined;
  }
  if (session.role !== "viewer" || !session.linkedId) return undefined;
  const record =
    session.viewerType === "starlink_client"
      ? await getStarlinkClientById(session.linkedId)
      : await getAcademyEnrollmentById(session.linkedId);
  const phone = canonicalPhone(record?.phone);
  return phone ? { phone, audience: "client" } : undefined;
}
