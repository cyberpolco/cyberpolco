import { cookies } from "next/headers";
import { routing, type Locale } from "@/i18n/routing";

// /admin/* sits outside the [locale] segment, so the login and password
// reset pages pick their language from next-intl's NEXT_LOCALE cookie (set
// whenever the visitor browsed the public site) instead of the URL.
export async function getLoginLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("NEXT_LOCALE")?.value;
  return routing.locales.includes(localeCookie as Locale) ? (localeCookie as Locale) : routing.defaultLocale;
}
