// Shared by the donation form (client) and submitDonationAction (server).
export const DONATION_LIMITS = {
  minCents: 100, // $1
  maxCents: 100_000, // $1,000 — keeps gifts inside typical mobile money per-transaction limits
  messageMaxLength: 500,
} as const;

export function formatDonationAmount(amountCents: number): string {
  return `$${(amountCents / 100).toFixed(2)}`;
}

// Suggested amounts in US dollars; the middle one is pre-selected.
export const DONATION_PRESETS = [5, 10, 25, 50, 100] as const;
export const DEFAULT_PRESET = 25;
