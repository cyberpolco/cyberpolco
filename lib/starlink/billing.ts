// Monthly billing periods per kit: a period starts on the same day each
// month (e.g. 18 Dec – 17 Jan, 18 Jan – 17 Feb), and only moves forward
// when a period is paid. Pure date maths on YYYY-MM-DD strings (UTC), so
// it's testable and never shifts with the server's timezone.
import type { SubscriptionPricingCents } from "@/lib/content/starlink-options";
import type { StarlinkSite } from "@/lib/db/starlink";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function toDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

// Same day next month, clamped to the month's last day (31 Jan → 28 Feb).
export function addMonths(iso: string, months: number): string {
  const d = toDate(iso);
  const day = d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return toIso(target);
}

/** The period that starts on `start`: it ends the day before the same date next month. */
export function periodFrom(start: string): { start: string; end: string } {
  return { start, end: addDays(addMonths(start, 1), -1) };
}

/** Start of the period after the one ending on `end`. */
export function nextPeriodStart(end: string): string {
  return addDays(end, 1);
}

export function todayIso(now = new Date()): string {
  // Invoices are dated in DRC time (Mbujimayi is UTC+2).
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lubumbashi" }).format(now);
}

/** The period the next renewal invoice for this kit should cover. */
export function nextBillingPeriod(site: Pick<StarlinkSite, "billingPeriodStart">, now = new Date()) {
  return periodFrom(isIsoDate(site.billingPeriodStart) ? site.billingPeriodStart : todayIso(now));
}

/** This kit's monthly price: its own if set, otherwise its plan's. */
export function kitMonthlyPriceCents(
  site: Pick<StarlinkSite, "monthlyPriceCents" | "subscriptionType">,
  pricing: SubscriptionPricingCents
): number {
  return typeof site.monthlyPriceCents === "number" && site.monthlyPriceCents > 0
    ? site.monthlyPriceCents
    : pricing[site.subscriptionType];
}

export function formatLongDate(iso: string, locale: "fr" | "en"): string {
  if (!isIsoDate(iso)) return iso;
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toDate(iso));
}

export function formatShortDate(iso: string, locale: "fr" | "en"): string {
  if (!isIsoDate(iso)) return iso;
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toDate(iso));
}

/** e.g. "Abonnement Starlink — Bureau (18 décembre 2026 – 17 janvier 2027)". */
export function subscriptionLineDescription(
  siteName: string,
  period: { start: string; end: string },
  locale: "fr" | "en"
): string {
  const range = `${formatLongDate(period.start, locale)} – ${formatLongDate(period.end, locale)}`;
  const label = locale === "fr" ? "Abonnement Starlink" : "Starlink subscription";
  return `${label}${siteName ? ` — ${siteName}` : ""} (${range})`;
}
