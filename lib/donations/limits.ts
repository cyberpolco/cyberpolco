// Shared by the donation form (client) and submitDonationAction (server).
export const DONATION_LIMITS = {
  minCents: 100, // $1
  // Not shown to donors (company decision). Only a typo guard: mobile money
  // operators apply their own, much lower, per-transaction limits.
  maxCents: 10_000_000, // $100,000
  messageMaxLength: 500,
} as const;

export function formatDonationAmount(amountCents: number): string {
  return `$${(amountCents / 100).toFixed(2)}`;
}

// Suggested amounts in US dollars; the middle one is pre-selected.
export const DONATION_PRESETS = [5, 10, 25, 50, 100] as const;
export const DEFAULT_PRESET = 25;
