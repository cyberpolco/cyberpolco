import { db } from "./client";
import { settings as settingsTable } from "./schema";
import {
  stats as defaultStats,
  socialLinks as defaultSocial,
  offices as defaultOffices,
} from "@/lib/content/company";
import { CERTIFICATE_SETTINGS_DEFAULTS, type CertificateSettings } from "@/lib/certificates/settings";
import { SUBSCRIPTION_PRICING_DEFAULTS_CENTS, type SubscriptionPricingCents } from "@/lib/content/starlink-options";

export type WhatsappMode = "off" | "staff" | "all";

export type SiteSettings = {
  stats: typeof defaultStats;
  socialLinks: typeof defaultSocial;
  offices: typeof defaultOffices;
  starlinkPricing: SubscriptionPricingCents;
  academyRegistrationFeeCents: number;
  certificateSettings: CertificateSettings;
  whatsappMode: WhatsappMode;
};

// $5 — the one-time public registration fee until a super_admin changes it.
export const ACADEMY_REGISTRATION_FEE_DEFAULT_CENTS = 500;

const SINGLETON_ID = "singleton";

const defaults: SiteSettings = {
  stats: defaultStats,
  socialLinks: defaultSocial,
  offices: defaultOffices,
  starlinkPricing: SUBSCRIPTION_PRICING_DEFAULTS_CENTS,
  academyRegistrationFeeCents: ACADEMY_REGISTRATION_FEE_DEFAULT_CENTS,
  certificateSettings: CERTIFICATE_SETTINGS_DEFAULTS,
  whatsappMode: "off",
};

export async function getSettings(): Promise<SiteSettings> {
  const [row] = await db.select().from(settingsTable);
  if (!row) return defaults;
  return {
    stats: row.stats,
    socialLinks: row.socialLinks,
    offices: row.offices ?? defaultOffices,
    starlinkPricing: row.starlinkPricing ?? SUBSCRIPTION_PRICING_DEFAULTS_CENTS,
    academyRegistrationFeeCents: row.academyRegistrationFeeCents ?? ACADEMY_REGISTRATION_FEE_DEFAULT_CENTS,
    certificateSettings: row.certificateSettings ?? CERTIFICATE_SETTINGS_DEFAULTS,
    whatsappMode: row.whatsappMode,
  };
}

export async function saveSettings(settings: SiteSettings): Promise<void> {
  await db
    .insert(settingsTable)
    .values({ id: SINGLETON_ID, ...settings })
    .onConflictDoUpdate({ target: settingsTable.id, set: settings });
}
