import { getAcademyEnrollments } from "@/lib/db/academy";
import { getDonations } from "@/lib/db/donations";
import { getPhoneConsents, type PhoneConsent } from "@/lib/db/phone-consents";
import { getStarlinkClients } from "@/lib/db/starlink";
import { getUsers } from "@/lib/db/users";
import { effectiveNumbers, type OwnNumbers } from "./own-numbers";

export const PHONE_GROUPS = ["staff", "starlink", "students", "donors", "other"] as const;
export type PhoneGroup = (typeof PHONE_GROUPS)[number];

export type PhoneEntry = {
  name: string;
  /** Where WhatsApp messages go, or the number as saved when it isn't usable. */
  phone: string;
  sms: string;
  momo: string;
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
  const accountOf = new Map(users.flatMap((u) => (u.linkedId ? [[u.linkedId, u] as const] : [])));
  // The account is linked to only one of a student's courses.
  const accountOfStudent = new Map(
    enrollments.flatMap((e) => {
      const account = accountOf.get(e.id);
      return account ? [[e.studentId, account] as const] : [];
    })
  );

  function group(people: { name: string; phone: string | null; own?: OwnNumbers }[], unanswered: "not_asked" | "once"): PhoneEntry[] {
    // A student has one record per course: same name and number, one line.
    const entries = new Map<string, PhoneEntry>();
    for (const person of people) {
      const { whatsapp: phone, sms, momo } = effectiveNumbers(person.own, person.phone);
      const consent = phone ? consentByPhone.get(phone) : undefined;
      if (phone) listed.add(phone);
      entries.set(`${phone ?? person.phone}|${person.name}`, {
        name: person.name,
        phone: phone ?? person.phone ?? "",
        sms: sms ?? "",
        momo: momo ?? "",
        answer: phone ? (consent?.status ?? unanswered) : "unusable",
        since: consent?.updatedAt ?? null,
      });
    }
    return [...entries.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  const staff = users.filter((u) => u.role !== "viewer");
  const donors = donations.filter((d) => d.status === "completed" && d.whatsappOptIn);
  const groups = {
    staff: group(staff.map((u) => ({ name: u.name || u.email, phone: u.phone, own: u })), "not_asked"),
    starlink: group(clients.map((c) => ({ name: c.name, phone: c.phone, own: accountOf.get(c.id) })), "not_asked"),
    students: group(
      enrollments.map((e) => ({ name: e.studentName, phone: e.phone, own: accountOfStudent.get(e.studentId) })),
      "not_asked"
    ),
    donors: group(donors.map((d) => ({ name: `${d.firstName} ${d.lastName}`, phone: d.phone })), "once"),
  };
  // Answered once, but the person since changed number or was deleted.
  const other = consents
    .filter((c) => !listed.has(c.phone))
    .map((c) => ({ name: "", phone: c.phone, sms: "", momo: "", answer: c.status, since: c.updatedAt }));
  return { ...groups, other };
}
