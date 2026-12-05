// Format of the login IDs minted by lib/db/login-ids.ts:
// cpc + kind ("ac" Academy, "sl" Starlink) + a yearly counter of 3+ digits
// + a 2-digit year, at cyberpolco.com — e.g. cpcac00126@cyberpolco.com.
// Kept free of DB imports so the login form (a client component) can use it.

export type LoginIdKind = "ac" | "sl";

export const LOGIN_ID_DOMAIN = "cyberpolco.com";

const PATTERNS: Record<LoginIdKind, RegExp> = {
  ac: /^cpcac\d{5,}@cyberpolco\.com$/i,
  sl: /^cpcsl\d{5,}@cyberpolco\.com$/i,
};

export function isLoginId(kind: LoginIdKind, value: string): boolean {
  return PATTERNS[kind].test(value.trim());
}

export const STUDENT_LOGIN_ID_EXAMPLE = "cpcac00126@cyberpolco.com";
