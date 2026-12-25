import crypto from "crypto";

// No 0/O or 1/I: numbers get read aloud and typed in.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 6;

// Derived from the session secret so there's no extra key to look after.
// Numbers are stored, so changing that secret doesn't affect issued ones.
function key(): Buffer {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error("ADMIN_SESSION_SECRET is not set.");
  return crypto.createHmac("sha256", secret).update("certificate-number:v1").digest();
}

/**
 * CPC-CERT-YY-XXXXXX, computed from the student, course and date. Without the
 * key it can't be worked out from those details. Each `attempt` gives an
 * unrelated code, for when the number is already taken: a replacement must
 * not look like the cancelled certificate it replaces.
 */
export function certificateNumber(
  about: { studentId: string; courseId: string; issuedAt: Date },
  attempt = 1
): string {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lubumbashi" }).format(about.issuedAt);
  const details = [about.studentId, about.courseId, date, ...(attempt > 1 ? [attempt] : [])];
  const digest = crypto.createHmac("sha256", key()).update(JSON.stringify(details)).digest();
  const code = Array.from(digest.subarray(0, CODE_LENGTH), (byte) => ALPHABET[byte % ALPHABET.length]).join("");
  return `CPC-CERT-${date.slice(2, 4)}-${code}`;
}

// The optional ending was used for taken numbers until December 2026.
const NUMBER = /^CPC-CERT-\d{2}-[2-9A-HJ-NP-Z]{6}(-\d{1,2})?$/;

/** Tidies a typed-in number; undefined if it can't be one. */
export function parseCertificateNumber(raw: string): string | undefined {
  const number = raw.trim().toUpperCase().replace(/[\s‐-―]+/g, "-");
  return NUMBER.test(number) ? number : undefined;
}
