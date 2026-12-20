"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { routing, type Locale } from "@/i18n/routing";
import { PORTAL_LOCALE_COOKIE } from "@/lib/i18n/portal";

// Same cookie next-intl uses on the public site, so the choice follows the
// learner there too (and the public site's choice follows them here).
export async function setPortalLocaleAction(locale: string): Promise<void> {
  if (!routing.locales.includes(locale as Locale)) return;
  const cookieStore = await cookies();
  const options = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" } as const;
  cookieStore.set("NEXT_LOCALE", locale, options);
  // Overrides a Starlink client's admin-set default language (see getPortalLocale).
  cookieStore.set(PORTAL_LOCALE_COOKIE, locale, options);
  revalidatePath("/admin", "layout");
}
