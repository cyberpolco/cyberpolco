import { expect, it, vi } from "vitest";

vi.mock("@/lib/db/users", () => ({
  getUsers: async () => [
    { name: "Tina", email: "tech@example.com", role: "technician", phone: "+243990000001" },
    { name: null, email: "admin@example.com", role: "teacher", phone: null },
    { email: "student@example.com", role: "viewer", phone: null, linkedId: "e2", momoPhone: "+243990000008" },
  ],
}));
vi.mock("@/lib/db/starlink", () => ({
  getStarlinkClients: async () => [
    { name: "Zoé", phone: "+243 99 000 00 02" },
    { name: "Ada", phone: "0990000003" },
  ],
}));
vi.mock("@/lib/db/academy", () => ({
  getAcademyEnrollments: async () => [
    { id: "e1", studentId: "S1", studentName: "Ben", phone: "+243990000004" },
    { id: "e2", studentId: "S1", studentName: "Ben", phone: "+243990000004" },
  ],
}));
vi.mock("@/lib/db/donations", () => ({
  getDonations: async () => [
    { status: "completed", whatsappOptIn: true, firstName: "Dan", lastName: "K", phone: "+243990000005" },
    { status: "completed", whatsappOptIn: false, firstName: "Eve", lastName: "K", phone: "+243990000006" },
  ],
}));
vi.mock("@/lib/db/phone-consents", () => ({
  getPhoneConsents: async () => [
    { phone: "+243990000002", status: "on", updatedAt: "2027-01-01" },
    { phone: "+243990000004", status: "off", updatedAt: "2027-01-02" },
    { phone: "+243990000007", status: "invited", updatedAt: "2027-01-03" },
  ],
}));

const { getPhoneDirectory } = await import("./directory");

it("lists every number once under its owner, with their answer", async () => {
  expect(await getPhoneDirectory()).toEqual({
    staff: [
      { name: "admin@example.com", phone: "", sms: "", momo: "", answer: "unusable", since: null },
      { name: "Tina", phone: "+243990000001", sms: "+243990000001", momo: "+243990000001", answer: "not_asked", since: null },
    ],
    starlink: [
      { name: "Ada", phone: "0990000003", sms: "", momo: "", answer: "unusable", since: null },
      { name: "Zoé", phone: "+243990000002", sms: "+243990000002", momo: "+243990000002", answer: "on", since: "2027-01-01" },
    ],
    students: [{ name: "Ben", phone: "+243990000004", sms: "+243990000004", momo: "+243990000008", answer: "off", since: "2027-01-02" }],
    donors: [{ name: "Dan K", phone: "+243990000005", sms: "+243990000005", momo: "+243990000005", answer: "once", since: null }],
    other: [{ name: "", phone: "+243990000007", sms: "", momo: "", answer: "invited", since: "2027-01-03" }],
  });
});
