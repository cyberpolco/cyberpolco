import type { StarlinkSite } from "@/lib/db/starlink";
import { kitRenewal } from "./billing";

export const PAYABLE_WINDOW_DAYS = 7;

/**
 * Whether the client's Pay button is open for a kit: in the last 7 days
 * before it renews (see kitRenewal), once overdue, or if it has never been
 * paid. An unpaid invoice opens it too — callers check that separately.
 */
export function isSubscriptionPayable(
  site: Pick<StarlinkSite, "billingPeriodStart" | "subscriptionStartDate">,
  now: Date
): boolean {
  const renewal = kitRenewal(site, now);
  return !renewal || renewal.daysLeft <= PAYABLE_WINDOW_DAYS;
}
