import type { SessionPayload } from "@/lib/auth/session";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { getUserById } from "@/lib/db/users";
import { canonicalPhone } from "./notify";

/** The number this account's notifications go to. `phone` is undefined if it has none that works. */
export async function myNotificationPhone(
  session: SessionPayload
): Promise<{ phone: string | undefined; audience: "staff" | "client" } | undefined> {
  if (session.role !== "viewer") {
    return { phone: canonicalPhone((await getUserById(session.userId))?.phone), audience: "staff" };
  }
  if (!session.linkedId) return undefined;
  const record =
    session.viewerType === "starlink_client"
      ? await getStarlinkClientById(session.linkedId)
      : await getAcademyEnrollmentById(session.linkedId);
  return { phone: canonicalPhone(record?.phone), audience: "client" };
}
