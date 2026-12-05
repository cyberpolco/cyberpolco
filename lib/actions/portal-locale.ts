"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { routing, type Locale } from "@/i18n/routing";

// Same cookie next-intl uses on the public site, so the choice follows the
// learner there too (and the public site's choice follows them here).
export async function setPortalLocaleAction(locale: string): Promise<void> {
  if (!routing.locales.includes(locale as Locale)) return;
  const cookieStore = await cookies();
  cookieStore.set("NEXT_LOCALE", locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/admin", "layout");
}
