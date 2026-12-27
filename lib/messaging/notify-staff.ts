import type { Role } from "@/lib/auth/roles";
import { getStaffPhones } from "@/lib/db/users";
import { notifyByPhone, whatsappOffered, type PhoneNotification } from "./notify";

type StaffRole = Exclude<Role, "viewer">;

/**
 * A short WhatsApp alert to staff who turned it on under My Profile. Never
 * throws. Don't put names of students, candidates or visitors in it: they
 * agreed to nothing here, and staff find the details in the portal.
 */
export async function notifyStaffByPhone(
  to: { roles: StaffRole[] } | { userId: string },
  message: Pick<PhoneNotification, "template" | "vars" | "dedupeKey">
): Promise<void> {
  try {
    if (!(await whatsappOffered("staff"))) return;
    const phones = await getStaffPhones(to);
    await Promise.all(
      phones.map((phone) =>
        notifyByPhone({ ...message, phone, audience: "staff", dedupeKey: `${message.dedupeKey}:${phone}` })
      )
    );
  } catch (err) {
    console.error(`Failed to alert staff by phone (${message.dedupeKey}):`, err);
  }
}
