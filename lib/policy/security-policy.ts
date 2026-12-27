import type { Role } from "@/lib/auth/roles";

/**
 * Raise this when the rules change: everyone is then asked to agree again.
 * Fixing a typo doesn't need it. Update SECURITY_POLICY_EFFECTIVE with it.
 */
export const SECURITY_POLICY_VERSION = "1.0";
export const SECURITY_POLICY_EFFECTIVE = "27 December 2026";
export const SECURITY_POLICY_APPROVED_BY = "Cyber PolCo Management";
export const SECURITY_POLICY_PATH = "/admin/security-policy";

/** Staff and teachers agree to it; learners and Starlink clients don't. */
export const isPolicyRole = (role: Role): boolean => role !== "viewer";

export function mustAgreeToPolicy(account: { role: Role; policyVersion?: string | null }): boolean {
  return isPolicyRole(account.role) && account.policyVersion !== SECURITY_POLICY_VERSION;
}

export const SECURITY_POLICY_SECTIONS: { title: string; body: string }[] = [
  {
    title: "Purpose",
    body: "This policy protects the information of Cyber PolCo, its clients, learners, candidates and partners.",
  },
  {
    title: "Who it applies to",
    body: "All staff, teachers, technicians, contractors and interns, on any device used for work.",
  },
  {
    title: "Responsibilities",
    body: "Cyber PolCo Management is responsible for this policy. Everyone must follow it and report problems.",
  },
  {
    title: "Access",
    body: "Access is granted by role and only where duties require it. A Super Admin approves requests. Access is removed on the day a person leaves or changes role.",
  },
  {
    title: "Accounts and passwords",
    body: "Accounts are personal and never shared. Passwords must be unique, at least 10 characters long, and never sent by email or chat, except temporary passwords that must be changed at first login.",
  },
  {
    title: "Confidential information",
    body: "Client, learner, candidate and payment information is used only for work. It must not be copied to personal accounts or shared without authorization.",
  },
  {
    title: "Devices",
    body: "Work devices must be locked when unattended, kept up to date and protected by a password or PIN. Loss or theft is reported immediately.",
  },
  {
    title: "Email and messages",
    body: "Check unexpected links, attachments and payment requests before acting on them.",
  },
  {
    title: "Incidents",
    body: "Report any suspected breach, lost device or mistake to admin@cyberpolco.com immediately, and no later than 24 hours. Honest reports made in good faith are not punished.",
  },
  {
    title: "Monitoring",
    body: "Important actions in the portal are recorded and may be reviewed for security.",
  },
  {
    title: "Breaches of this policy",
    body: "Breaches may lead to loss of access, disciplinary action or legal action.",
  },
  {
    title: "Review",
    body: "This policy is reviewed every year and after any serious incident.",
  },
];
