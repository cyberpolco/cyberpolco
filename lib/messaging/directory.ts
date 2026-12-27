import { getAcademyEnrollments } from "@/lib/db/academy";
import { getDonations } from "@/lib/db/donations";
import { getPhoneConsents, type PhoneConsent } from "@/lib/db/phone-consents";
import { getStarlinkClients } from "@/lib/db/starlink";
import { getUsers } from "@/lib/db/users";
import { canonicalPhone } from "./notify";

export const PHONE_GROUPS = ["staff", "starlink", "students", "donors", "other"] as const;
export type PhoneGroup = (typeof PHONE_GROUPS)[number];

export type PhoneEntry = {
  name: string;
  /** As messages use it, or as it was saved when it isn't usable. */
  phone: string;
  /** "once": a donor who agreed to a single thank-you. */
  answer: PhoneConsent["status"] | "not_asked" | "unusable" | "once";
  since: string | null;
};

/** Every number WhatsApp could write to, by who it belongs to, for the admin page. */
export async function getPhoneDirectory(): Promise<Record<PhoneGroup, PhoneEntry[]>> {
  const [users, clients, enrollments, donations, consents] = await Promise.all([
    getUsers(),
    getStarlinkClients(),
    getAcademyEnrollments(),
    getDonations(),
    getPhoneConsents(),
  ]);
  const consentByPhone = new Map(consents.map((c) => [c.phone, c]));
  const listed = new Set<string>();

  function group(people: { name: string; phone: string | null }[], unanswered: "not_asked" | "once"): PhoneEntry[] {
    // A student has one record per course: same name and number, one line.
    const entries = new Map<string, PhoneEntry>();
    for (const person of people) {
      const phone = canonicalPhone(person.phone);
      const consent = phone ? consentByPhone.get(phone) : undefined;
      if (phone) listed.add(phone);
      entries.set(`${phone ?? person.phone}|${person.name}`, {
        name: person.name,
        phone: phone ?? person.phone ?? "",
        answer: phone ? (consent?.status ?? unanswered) : "unusable",
        since: consent?.updatedAt ?? null,
      });
    }
    return [...entries.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  const staff = users.filter((u) => u.role !== "viewer");
  const donors = donations.filter((d) => d.status === "completed" && d.whatsappOptIn);
  const groups = {
    staff: group(staff.map((u) => ({ name: u.name || u.email, phone: u.phone })), "not_asked"),
    starlink: group(clients, "not_asked"),
    students: group(enrollments.map((e) => ({ name: e.studentName, phone: e.phone })), "not_asked"),
    donors: group(donors.map((d) => ({ name: `${d.firstName} ${d.lastName}`, phone: d.phone })), "once"),
  };
  // Answered once, but the person since changed number or was deleted.
  const other = consents
    .filter((c) => !listed.has(c.phone))
    .map((c) => ({ name: "", phone: c.phone, answer: c.status, since: c.updatedAt }));
  return { ...groups, other };
}
